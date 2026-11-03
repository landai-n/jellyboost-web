import Download from '@mui/icons-material/Download';
import Warning from '@mui/icons-material/Warning';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { downloadEntryLabel, downloadLine } from 'jellyboost/discover/format';
import { isStalled } from 'jellyboost/discover/status';
import type { DownloadEntry, DownloadInfo } from 'jellyboost/discover/types';

const DownloadBar: FC<{ entry: DownloadEntry }> = ({ entry }) => (
    <LinearProgress
        variant='determinate'
        value={entry.progress * 100}
        color={isStalled(entry) ? 'warning' : 'primary'}
        sx={{ height: 6, borderRadius: 3 }}
    />
);

/** The download panel: a summary, then one line per download when there are several. */
const DownloadPanel: FC<{ download: DownloadInfo }> = ({ download }) => {
    const entryTitle = download.entries[0]?.title;

    return (
        <Stack spacing={1} sx={{ my: 1.5 }}>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
                {isStalled(download) ? <Warning fontSize='small' color='warning' /> : <Download fontSize='small' color='primary' />}
                <Typography variant='body2'>{downloadLine(download)}</Typography>
            </Stack>
            <DownloadBar entry={download} />
            {download.entries.length > 1 && (
                <Stack component='ul' spacing={1} sx={{ listStyle: 'none', p: 0, m: 0 }}>
                    {download.entries.map(entry => (
                        <li key={`${entry.title}|${entry.seasons.join(',')}`}>
                            <Typography variant='caption' sx={{ opacity: 0.8 }}>
                                <b>{downloadEntryLabel(entry)}</b> · {downloadLine(entry)}
                            </Typography>
                            <DownloadBar entry={entry} />
                        </li>
                    ))}
                </Stack>
            )}
            {download.entries.length === 1 && entryTitle && (
                <Typography variant='caption' sx={{ opacity: 0.7 }}>{entryTitle}</Typography>
            )}
        </Stack>
    );
};

export default DownloadPanel;
