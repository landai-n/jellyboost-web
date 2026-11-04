import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import React, { type FC, useCallback } from 'react';

import globalize from 'lib/globalize';

import { downloadProgress, describedTier, hasTiers, noFrenchDub, shownWalk, singleTier, tierDescriptionKey, tierName, walkLine } from 'jellyboost/releases/format';
import { isUnavailable, useCancelRelease, useReleases, useSearchRelease } from 'jellyboost/releases/hooks';
import type { ReleasesItem } from 'jellyboost/releases/types';

const tierText = (tier: number) => (tier >= 6 ? globalize.translate(tierName(tier)) : tierName(tier));

/** "T1 · original audio + French audio, English + French subtitles" */
function tierLine(item: ReleasesItem, tier: number): string {
    const dubNone = noFrenchDub(item);
    const description = describedTier(item.ladder, tier, dubNone) >= 6 ? '' : globalize.translate(tierDescriptionKey(item.ladder, tier, dubNone));
    return description ? `${tierText(tier)} · ${description}` : tierText(tier);
}

/** Where the tier of this copy stands: a title's own, or the spread over a season or series. */
function currentLine(item: ReleasesItem): string {
    const single = singleTier(item);
    if (single?.effectiveTier != null) return tierLine(item, single.effectiveTier);

    const parts = Object.entries(item.summary.byTier).map(([ tier, count ]) => globalize.translate('JellyboostReleasesFilesAtTier', count, tierText(Number(tier))));
    if (item.summary.unknown > 0) parts.push(globalize.translate('JellyboostReleasesFilesUnknown', item.summary.unknown));
    return parts.join(' · ');
}

const ReleasesBody: FC<{ itemId: string, item: ReleasesItem }> = ({ itemId, item }) => {
    const search = useSearchRelease(itemId);
    const cancel = useCancelRelease(itemId);
    const { mutate: startSearch } = search;
    const { mutate: stopSearch } = cancel;
    const onSearch = useCallback(() => startSearch(), [ startSearch ]);
    const onCancel = useCallback(() => stopSearch(), [ stopSearch ]);
    const running = item.summary.activeWalks > 0;
    const walk = shownWalk(item);
    const line = walk && (running || walk.status !== 'cancelled') ? walkLine(walk) : null;
    const progress = downloadProgress(item);
    const archived = item.archivedCount > 0;
    const failure = search.error ?? cancel.error;

    return (
        <Box className='jellyboost-releases' sx={{ my: 2, maxWidth: '40em' }}>
            <Typography variant='h3' sx={{ fontSize: '1.1em', mb: 0.5 }}>
                {globalize.translate('JellyboostReleasesTitle')}
            </Typography>
            <Typography>{globalize.translate('JellyboostReleasesCurrent', currentLine(item))}</Typography>
            {archived && item.source === 'snapshot' && (
                <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostReleasesFromArchive')}</Typography>
            )}
            {item.summary.canImprove ? (
                <>
                    <Typography variant='body2' color='text.secondary' sx={{ mt: 0.5 }}>
                        {globalize.translate('JellyboostReleasesBetter')}
                    </Typography>
                    <Box component='ul' sx={{ m: 0, pl: 3 }}>
                        {item.betterTiers.map(tier => (
                            <li key={tier}><Typography variant='body2'>{tierLine(item, tier)}</Typography></li>
                        ))}
                    </Box>
                </>
            ) : (
                <Typography variant='body2' color='text.secondary' sx={{ mt: 0.5 }}>
                    {globalize.translate(item.summary.known > 0 && item.summary.unknown === 0 ? 'JellyboostReleasesBest' : 'JellyboostReleasesUnknown')}
                </Typography>
            )}

            {line && (
                <Box sx={{ mt: 1 }}>
                    <Typography variant='body2'>{globalize.translate(line.key, ...line.args)}</Typography>
                    {running && <LinearProgress variant={progress === null ? 'indeterminate' : 'determinate'} value={progress ?? undefined} sx={{ mt: 0.5 }} />}
                </Box>
            )}
            {failure && <Alert severity='error' sx={{ mt: 1 }}>{failure.message}</Alert>}

            {(item.summary.canImprove || running) && (
                <Box sx={{ mt: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    <Button
                        variant='contained'
                        disabled={running || search.isPending}
                        onClick={onSearch}
                    >
                        {globalize.translate(running ? 'JellyboostReleasesSearching' : 'JellyboostReleasesSearch')}
                    </Button>
                    {running && (
                        <Button variant='outlined' color='inherit' disabled={cancel.isPending} onClick={onCancel}>
                            {globalize.translate('ButtonCancel')}
                        </Button>
                    )}
                </Box>
            )}
            {item.summary.canImprove && (
                <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mt: 0.5 }}>
                    {globalize.translate('JellyboostReleasesSafe')}
                </Typography>
            )}
        </Box>
    );
};

/**
 * "Better version" on the details page of a movie, episode, season or series: the quality tier of the copy,
 * the better tiers that exist and a button to search for one. Renders nothing when the user has no right to
 * it, arr-releases is not set up or down, or nothing is known about the title: the page never shows an error for it.
 */
const ReleasesPanel: FC<{ itemId: string }> = ({ itemId }) => {
    const { data, error } = useReleases(itemId);

    if (error && !isUnavailable(error)) console.debug('[Jellyboost] releases unavailable', error);
    if (!hasTiers(data)) return null;

    return <ReleasesBody itemId={itemId} item={data} />;
};

export default ReleasesPanel;
