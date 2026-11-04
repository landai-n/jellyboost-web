import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useState } from 'react';

import globalize from 'lib/globalize';

import { formatBytes } from 'jellyboost/discover/format';
import { blockedKey } from 'jellyboost/prune/labels';
import { usePrunePreview, useRunPrune } from 'jellyboost/prune/hooks';

import { UnitTable } from './UnitTable';

/** What a run would announce now (a dry run), who is next, what is left alone, and the "run now" buttons. */
export const PreviewSection: FC = () => {
    const preview = usePrunePreview();
    const run = useRunPrune();
    const [ showExcluded, setShowExcluded ] = useState(false);
    const onToggle = useCallback((e: ChangeEvent<HTMLInputElement>) => setShowExcluded(e.target.checked), []);
    const { refetch } = preview;
    const onRefresh = useCallback(() => {
        void refetch();
    }, [ refetch ]);
    const { mutate } = run;
    const onRun = useCallback(() => mutate(false), [ mutate ]);
    const onRunConfirmed = useCallback(() => mutate(true), [ mutate ]);

    const data = preview.data;
    const blocked = blockedKey(data?.blocked);
    const space = data?.space;
    const held = run.data?.waitingForConfirmation ?? 0;
    const needsConfirm = !!data?.capReached || held > 0;

    return (
        <Stack spacing={2}>
            {data && !data.enabled && <Alert severity='info'>{globalize.translate('JellyboostPruneOff')}</Alert>}
            {blocked && <Alert severity='warning'>{globalize.translate(blocked)}</Alert>}
            {preview.isError && <Alert severity='error'>{preview.error.message}</Alert>}

            <Stack direction='row' spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Button variant='outlined' onClick={onRefresh} disabled={preview.isFetching}>{globalize.translate('JellyboostPruneRefresh')}</Button>
                <Button onClick={onRun} disabled={!data?.enabled || run.isPending}>{globalize.translate('JellyboostPruneRunNow')}</Button>
                {needsConfirm && (
                    <Button color='warning' onClick={onRunConfirmed} disabled={!data?.enabled || run.isPending}>
                        {globalize.translate('JellyboostPruneRunConfirm')}
                    </Button>
                )}
            </Stack>

            {run.isSuccess && (
                <Alert severity='success'>
                    {globalize.translate('JellyboostPruneRan', run.data.announced, run.data.withdrawn, run.data.pruned, run.data.postponed, formatBytes(run.data.freedBytes))}
                    {held > 0 && ` ${globalize.translate('JellyboostPruneWaiting', held)}`}
                </Alert>
            )}
            {run.isError && <Alert severity='error'>{run.error.message}</Alert>}

            {data && space && (
                <>
                    <Typography>
                        {space.known ?
                            globalize.translate('JellyboostPruneSpace', formatBytes(space.freeBytes), formatBytes(space.totalBytes), space.freePercent) :
                            globalize.translate('JellyboostPruneSpaceUnknown')}
                    </Typography>
                    {space.known && (
                        <Typography color='text.secondary'>
                            {data.active ?
                                globalize.translate('JellyboostPruneSpaceLow', data.lowPercent, data.targetPercent) :
                                globalize.translate('JellyboostPruneSpaceOk', data.lowPercent)}
                            {data.pendingBytes > 0 && ` ${globalize.translate('JellyboostPrunePendingBytes', formatBytes(data.pendingBytes))}`}
                        </Typography>
                    )}

                    <Typography variant='subtitle1' sx={{ fontWeight: 600 }}>
                        {data.wouldAnnounce.length ?
                            globalize.translate('JellyboostPruneWouldAnnounce', data.wouldAnnounce.length, formatBytes(data.wouldAnnounce.reduce((sum, u) => sum + u.bytes, 0))) :
                            globalize.translate('JellyboostPruneNothing')}
                    </Typography>
                    {data.capReached && <Alert severity='warning'>{globalize.translate('JellyboostPruneCapReached')}</Alert>}
                    {data.wouldAnnounce.length > 0 && <UnitTable units={data.wouldAnnounce} />}

                    {data.nextInLine.length > 0 && (
                        <>
                            <Typography variant='subtitle1' sx={{ fontWeight: 600 }}>{globalize.translate('JellyboostPruneNextInLine')}</Typography>
                            <UnitTable units={data.nextInLine} />
                        </>
                    )}

                    <FormControlLabel
                        label={globalize.translate('JellyboostPruneLeftAlone', data.excluded.length)}
                        control={<Checkbox checked={showExcluded} onChange={onToggle} />}
                    />
                    {showExcluded && data.excluded.length > 0 && <UnitTable units={data.excluded} excluded />}
                </>
            )}
        </Stack>
    );
};
