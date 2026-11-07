import CloudDownload from '@mui/icons-material/CloudDownload';
import Warning from '@mui/icons-material/Warning';
import classNames from 'classnames';
import React, { type FC } from 'react';

import { downloadDetails, downloadEntryLabel, downloadHead, isWaitingDownload } from 'jellyboost/discover/format';
import { isStalled } from 'jellyboost/discover/status';
import type { DownloadEntry, DownloadInfo } from 'jellyboost/discover/types';

const Bar: FC<{ entry: DownloadEntry }> = ({ entry }) => (
    <div className={classNames('jbd-bar', { paused: isWaitingDownload(entry.status), failed: isStalled(entry) })}>
        <span style={{ width: `${(entry.progress * 100).toFixed(1)}%` }} />
    </div>
);

/**
 * How far the server has got downloading a requested title (Jellyboost Design System, DownloadPanel): a
 * download to the Jellyfin server, not to the device. The status and percent, the bar, the sizes and
 * time left, then the release; with several releases, one entry each.
 */
const DownloadPanel: FC<{ download: DownloadInfo }> = ({ download }) => {
    const failed = isStalled(download);
    const details = downloadDetails(download);
    const single = download.entries.length <= 1;

    return (
        <div className='jbd-info-box'>
            <div className={classNames('jbd-info-head', { failed })}>
                {failed ? <Warning aria-hidden='true' /> : <CloudDownload aria-hidden='true' />}
                {downloadHead(download)}
            </div>
            <Bar entry={download} />
            {details && <div className='jbd-hint'>{details}</div>}
            {single && download.entries[0]?.title && <div className='jbd-hint jbd-release'>{download.entries[0].title}</div>}
            {!single && download.entries.map(entry => (
                <div key={`${entry.title}|${entry.seasons.join(',')}`} className='jbd-dl-entry'>
                    <div className='jbd-dl-entry-name'>{downloadEntryLabel(entry)}</div>
                    <Bar entry={entry} />
                    <div className='jbd-hint'>{[ downloadHead(entry), downloadDetails(entry) ].filter(Boolean).join(' · ')}</div>
                </div>
            ))}
        </div>
    );
};

export default DownloadPanel;
