import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import TranslateIcon from '@mui/icons-material/Translate';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { describedTier, downloadProgress, hasTiers, noFrenchDub, shownWalk, singleTier, tierDescriptionKey } from 'jellyboost/releases/format';
import { isUnavailable, useCancelRelease, useReleases, useSearchRelease } from 'jellyboost/releases/hooks';
import type { ReleasesItem, ReleasesWalk } from 'jellyboost/releases/types';

// Written for people who just want to watch: what languages this copy has, whether a better one may exist,
// one button. No tier numbers, no disks, nothing shown when there is nothing useful to say.

/** "Original audio · English subtitles", or null when the tier has no words (below the lowest). */
function languages(item: ReleasesItem, tier: number): string | null {
    const dubNone = noFrenchDub(item);
    return describedTier(item.ladder, tier, dubNone) >= 6 ? null : globalize.translate(tierDescriptionKey(item.ladder, tier, dubNone));
}

/** What this copy has: a title's own languages, or how many episodes could be better. */
function currentLine(item: ReleasesItem): string | null {
    const single = singleTier(item);
    if (single?.effectiveTier != null) {
        const text = languages(item, single.effectiveTier);
        return text ? globalize.translate('JellyboostReleasesHas', text) : globalize.translate('JellyboostReleasesHasLittle');
    }

    const best = item.betterTiers[0];
    const improvable = best == null ? 0 : Object.entries(item.summary.byTier).filter(([ tier ]) => Number(tier) > best).reduce((sum, [ , count ]) => sum + count, 0);
    return improvable > 0 ? globalize.translate('JellyboostReleasesEpisodes', improvable, item.summary.known) : null;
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

const ReleasesBody: FC<{ itemId: string, item: ReleasesItem }> = ({ itemId, item }) => {
    const search = useSearchRelease(itemId);
    const cancel = useCancelRelease(itemId);
    const { mutate: startSearch } = search;
    const { mutate: stopSearch } = cancel;
    const onSearch = useCallback(() => startSearch(), [ startSearch ]);
    const onCancel = useCallback(() => stopSearch(), [ stopSearch ]);

    const running = item.summary.activeWalks > 0 || search.isPending;
    const progress = downloadProgress(item);
    const status = outcome(shownWalk(item), progress);
    const best = item.betterTiers[0];
    const bestText = best == null ? null : languages(item, best);
    const current = currentLine(item);
    const canImprove = item.summary.canImprove && !!bestText;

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
                {canImprove && !running && (
                    <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostReleasesCouldHave', bestText)}</Typography>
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
 * no right to it, arr-releases is not set up or down, nothing is known about the title, or it is already the best:
 * the page never shows an error for it.
 */
const ReleasesPanel: FC<{ itemId: string }> = ({ itemId }) => {
    const { data, error } = useReleases(itemId);

    if (error && !isUnavailable(error)) console.debug('[Jellyboost] releases unavailable', error);
    if (!hasTiers(data)) return null;

    return <ReleasesBody itemId={itemId} item={data} />;
};

export default ReleasesPanel;
