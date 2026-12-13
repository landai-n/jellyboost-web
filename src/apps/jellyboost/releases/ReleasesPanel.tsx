import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import TranslateIcon from '@mui/icons-material/Translate';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC, useCallback } from 'react';

import { useApi } from 'hooks/useApi';
import { getUserLanguages, type LanguagesApiClient } from 'jellyboost/languages/settings';
import globalize from 'lib/globalize';

import { betterFor, forYou, mergeGains, personLanguages, tierGainsFor } from 'jellyboost/releases/forYou';
import { type Gain, ladderOf, missingFor, tierContents } from 'jellyboost/releases/ladder';
import { downloadProgress, hasTiers, isPreparing, shownWalk, singleTier } from 'jellyboost/releases/format';
import { isUnavailable, useCancelRelease, useReleases, useSearchRelease } from 'jellyboost/releases/hooks';
import { languageName, listOf, type StreamLike, type Tracks, tracksOf } from 'jellyboost/releases/tracks';
import type { ReleasesItem, ReleasesWalk } from 'jellyboost/releases/types';

// Written for people who just want to watch: what languages this copy has, whether a better one may exist,
// one button. No tier numbers, no disks, nothing shown when there is nothing useful to say.

const locale = () => globalize.getCurrentLocale() || 'en-US';
const and = () => globalize.translate('JellyboostReleasesAnd');
const names = (codes: string[]) => listOf(codes.map(c => languageName(c, locale())), and());

/** "English audio, French subtitles", from the file's real tracks. */
function tracksLine(tracks: Tracks): string {
    const parts: string[] = [];
    if (tracks.audio.length) parts.push(globalize.translate('JellyboostReleasesAudio', names(tracks.audio)));
    parts.push(tracks.subtitles.length ? globalize.translate('JellyboostReleasesSubtitles', names(tracks.subtitles)) : globalize.translate('JellyboostReleasesNoSubtitles'));
    return parts.join(', ');
}

/** "Original and French audio, English and French subtitles", or null when the tier has no words (below the ladder). */
function languages(item: ReleasesItem, tier: number): string | null {
    const contents = tierContents(ladderOf(item), tier);
    if (!contents) return null;
    if (contents.without) {
        return `${globalize.translate('JellyboostReleasesAudio', names(contents.audio))}, ${globalize.translate('JellyboostReleasesWithoutSubtitles', names([ contents.without ]))}`;
    }
    const audio = listOf([
        ...(contents.original && !ladderOf(item).original ? [ globalize.translate('JellyboostReleasesOriginal') ] : []),
        ...contents.audio.map(c => languageName(c, locale()))
    ], and());
    const subtitles = contents.subtitles.length ? globalize.translate('JellyboostReleasesSubtitles', names(contents.subtitles)) : globalize.translate('JellyboostReleasesNoSubtitles');
    return `${globalize.translate('JellyboostReleasesAudio', audio)}, ${subtitles}`;
}

/** "French audio", "Indonesian subtitles", "the original audio". */
function gainText(gain: Gain): string {
    if (gain.kind === 'original') return globalize.translate('JellyboostReleasesNeedOriginalAudio');
    return globalize.translate(gain.kind === 'audio' ? 'JellyboostReleasesGainAudio' : 'JellyboostReleasesGainSubtitles', languageName(gain.language, locale()));
}

const gainsText = (gains: Gain[]) => listOf(gains.map(gainText), and());

/**
 * What the best tier brings the person to each file whose tier is known, from the tiers alone; null when the person's
 * languages are unknown or no file's tier can be compared.
 */
function filesGains(item: ReleasesItem, best: number, personal: string[]): Gain[][] | null {
    const ladder = ladderOf(item);
    const gains = item.items
        .map(i => (i.effectiveTier == null ? null : tierGainsFor(ladder, i.effectiveTier, best, personal)))
        .filter((g): g is Gain[] => g !== null);
    return gains.length ? gains : null;
}

interface CouldHave {
    /** "A better version may exist, with English subtitles." */
    text: string
    /** "Versions in Indonesian aren't searched for yet.", for the person's languages no search looks for. */
    note: string | null
}

/** What the best version adds to a single file whose tracks are known; undefined when the tracks do not settle it. */
function couldAddToFile(item: ReleasesItem, best: number, tracks: Tracks, personal: string[]): CouldHave | null | undefined {
    const ladder = ladderOf(item);
    const better = betterFor(ladder, best, tracks, personal);
    if (better) {
        if (!better.gains.length) return null;
        const note = better.notSearched.length ? globalize.translate('JellyboostReleasesNotSearched', names(better.notSearched)) : null;
        return { text: globalize.translate('JellyboostReleasesCouldAdd', gainsText(better.gains)), note };
    }
    const missing = missingFor(ladder, best, tracks);
    return missing?.length ? { text: globalize.translate('JellyboostReleasesCouldAdd', gainsText(missing)), note: null } : undefined;
}

/**
 * What the best version would bring. When the person's languages are known, only what that person can use, from the file's
 * tracks or else the tiers (null when it brings them nothing, which hides the offer); otherwise what it adds to the file,
 * else the tier's words.
 */
function couldHaveLine(item: ReleasesItem, best: number, tracks: Tracks | null, personal: string[]): CouldHave | null {
    if (tracks && singleTier(item)) {
        const added = couldAddToFile(item, best, tracks, personal);
        if (added !== undefined) return added;
    }
    // no tracks to look at (a season, a series, a file not probed): the tiers say what the person would gain
    const perFile = filesGains(item, best, personal);
    if (perFile) {
        const gains = mergeGains(perFile);
        return gains.length ? { text: globalize.translate('JellyboostReleasesCouldAdd', gainsText(gains)), note: null } : null;
    }
    const text = languages(item, best);
    return text ? { text: globalize.translate('JellyboostReleasesCouldHave', text), note: null } : null;
}

/** What this copy has: the file's real tracks, a title's tier in words, or how many episodes could be better (for the person). */
function currentLine(item: ReleasesItem, tracks: Tracks | null, personal: string[]): string | null {
    const single = singleTier(item);
    if (single && tracks) return globalize.translate('JellyboostReleasesHas', tracksLine(tracks));
    if (single?.effectiveTier != null) {
        const text = languages(item, single.effectiveTier);
        return text ? globalize.translate('JellyboostReleasesHas', text) : globalize.translate('JellyboostReleasesHasLittle');
    }

    const best = item.betterTiers[0];
    const perFile = best == null ? null : filesGains(item, best, personal);
    if (perFile) {
        const useful = perFile.filter(g => g.length).length;
        return useful > 0 ? globalize.translate('JellyboostReleasesEpisodes', useful, item.summary.known) : null;
    }
    const improvable = best == null ? 0 : Object.entries(item.summary.byTier).filter(([ tier ]) => Number(tier) > best).reduce((sum, [ , count ]) => sum + count, 0);
    return improvable > 0 ? globalize.translate('JellyboostReleasesEpisodes', improvable, item.summary.known) : null;
}

/** The languages of the person looking: understood languages, else audio, subtitle or metadata language. */
function usePersonLanguages(): string[] {
    const { user, __legacyApiClient__: apiClient } = useApi();
    const userId = user?.Id;
    const { data, isPending } = useQuery({
        queryKey: [ 'JellyboostUserLanguages', userId ],
        queryFn: () => getUserLanguages(apiClient as unknown as LanguagesApiClient, userId!),
        enabled: !!userId && !!apiClient,
        retry: false,
        staleTime: 5 * 60_000
    });
    // the understood languages come first: wait for them rather than show a line from the fallbacks that then changes
    if (!user || (isPending && !!apiClient)) return [];
    return personLanguages({
        understood: data?.UnderstoodLanguages,
        audioPreference: user.Configuration?.AudioLanguagePreference,
        subtitlePreference: user.Configuration?.SubtitleLanguagePreference,
        metadataLanguage: data?.MetadataLanguage
    });
}

/** "For you: French audio", or "Nothing in your language yet", for the person looking; null when unknown. */
function forYouLine(item: ReleasesItem, tracks: Tracks | null, personal: string[]): string | null {
    if (!tracks || !singleTier(item)) return null;
    const fit = forYou(tracks, personal);
    if (!fit) return null;
    if (fit.kind === 'nothing') return globalize.translate('JellyboostReleasesForYouNothing');
    const name = languageName(fit.language, locale());
    return globalize.translate(fit.kind === 'audio' ? 'JellyboostReleasesForYouAudio' : 'JellyboostReleasesForYouSubtitles', name);
}

type Outcome = { tone: 'progress' | 'good' | 'neutral', key: string, args: number[] };

/** The search, in everyday words. Finished searches that changed nothing still say so: the person asked. */
function outcome(walk: ReleasesWalk | null, progress: number | null): Outcome | null {
    if (!walk) return null;
    switch (walk.status) {
        case 'queued':
        case 'searching': return { tone: 'progress', key: 'JellyboostReleasesLooking', args: [] };
        case 'downloading': return { tone: 'progress', key: 'JellyboostReleasesDownloading', args: [ progress ?? Math.round(walk.progress ?? 0) ] };
        case 'verifying':
        case 'importing': return { tone: 'progress', key: 'JellyboostReleasesAlmost', args: [] };
        case 'done':
        case 'exhausted':
            return walk.startTier != null && walk.currentTier != null && walk.currentTier < walk.startTier ?
                { tone: 'good', key: 'JellyboostReleasesFound', args: [] } :
                { tone: 'neutral', key: 'JellyboostReleasesNotFound', args: [] };
        case 'cancelled': return null;
        default: return { tone: 'neutral', key: 'JellyboostReleasesFailed', args: [] };
    }
}

const ReleasesBody: FC<{ itemId: string, item: ReleasesItem, tracks: Tracks | null }> = ({ itemId, item, tracks }) => {
    const search = useSearchRelease(itemId);
    const cancel = useCancelRelease(itemId);
    const spoken = usePersonLanguages();
    const { mutate: startSearch } = search;
    const { mutate: stopSearch } = cancel;
    const onSearch = useCallback(() => startSearch(), [ startSearch ]);
    const onCancel = useCallback(() => stopSearch(), [ stopSearch ]);

    const preparing = isPreparing(item);
    const running = item.summary.activeWalks > 0 || search.isPending || preparing;
    const progress = downloadProgress(item);
    const status = preparing ? { tone: 'progress', key: 'JellyboostReleasesPreparing', args: [] } as Outcome : outcome(shownWalk(item), progress);
    const best = item.betterTiers[0];
    const could = best == null ? null : couldHaveLine(item, best, tracks, spoken);
    const current = currentLine(item, tracks, spoken);
    const personal = forYouLine(item, tracks, spoken);
    const canImprove = item.summary.canImprove && !!could;

    // nothing to offer and nothing happening: stay out of the way
    if (!canImprove && !running && status?.tone !== 'good') return null;

    return (
        <Box
            className='jellyboost-releases'
            sx={{ my: 2, p: 1.5, maxWidth: '36em', display: 'flex', gap: 1.5, alignItems: 'flex-start', borderRadius: 2, border: 1, borderColor: 'divider' }}
        >
            {status?.tone === 'good' ?
                <CheckCircleOutlineIcon color='success' sx={{ mt: 0.25 }} /> :
                <TranslateIcon sx={{ mt: 0.25, opacity: 0.7 }} />}
            <Box sx={{ flex: 1, minWidth: 0 }}>
                {current && <Typography>{current}</Typography>}
                {personal && <Typography variant='body2'>{personal}</Typography>}
                {canImprove && !running && (
                    <Typography variant='body2' color='text.secondary'>{could?.text}</Typography>
                )}
                {canImprove && !running && could?.note && (
                    <Typography variant='body2' color='text.secondary'>{could.note}</Typography>
                )}

                {status && (status.tone !== 'progress' || running) && (
                    <Typography variant='body2' sx={{ mt: 0.75 }} color={status.tone === 'good' ? 'success.main' : undefined}>
                        {globalize.translate(status.key, ...status.args)}
                    </Typography>
                )}
                {running && (
                    <LinearProgress variant={progress === null ? 'indeterminate' : 'determinate'} value={progress ?? undefined} sx={{ mt: 0.75, borderRadius: 1 }} />
                )}
                {(search.error ?? cancel.error) && (
                    <Typography variant='body2' sx={{ mt: 0.75 }}>{globalize.translate('JellyboostReleasesFailed')}</Typography>
                )}

                <Box sx={{ mt: 1, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    {canImprove && !running && (
                        <Button variant='contained' size='small' onClick={onSearch}>
                            {globalize.translate('JellyboostReleasesSearch')}
                        </Button>
                    )}
                    {running && (
                        <Button size='small' color='inherit' disabled={cancel.isPending} onClick={onCancel}>
                            {globalize.translate('JellyboostReleasesStop')}
                        </Button>
                    )}
                    {(canImprove || running) && (
                        <Typography variant='caption' color='text.secondary'>
                            {globalize.translate(running ? 'JellyboostReleasesKeepWatching' : 'JellyboostReleasesNoRisk')}
                        </Typography>
                    )}
                </Box>
            </Box>
        </Box>
    );
};

/**
 * "Better version" on the details page of a movie, episode, season or series. Renders nothing when the user has
 * no right to it, jellyboost-grab is not set up or down, nothing is known about the title, or it is already the best:
 * the page never shows an error for it.
 */
const ReleasesPanel: FC<{ itemId: string, streams?: StreamLike[] | null }> = ({ itemId, streams }) => {
    const { data, error } = useReleases(itemId);

    if (error && !isUnavailable(error)) console.debug('[Jellyboost] releases unavailable', error);
    if (!hasTiers(data)) return null;

    return <ReleasesBody itemId={itemId} item={data} tracks={tracksOf(streams)} />;
};

export default ReleasesPanel;
