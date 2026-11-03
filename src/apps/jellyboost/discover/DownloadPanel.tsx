import Download from '@mui/icons-material/Download';
import Warning from '@mui/icons-material/Warning';
import React, { type FC } from 'react';

import { downloadEntryLabel, downloadLine } from 'jellyboost/discover/format';
import { isStalled } from 'jellyboost/discover/status';
import type { DownloadEntry, DownloadInfo } from 'jellyboost/discover/types';

import './discover.scss';

const DownloadBar: FC<{ entry: DownloadEntry }> = ({ entry }) => (
    <div className={`dscv-progress ${entry.status}`}>
        <span style={{ width: `${(entry.progress * 100).toFixed(1)}%` }} />
    </div>
);

/** The download panel: a summary, then one line per download when there are several. */
const DownloadPanel: FC<{ download: DownloadInfo }> = ({ download }) => {
    const entryTitle = download.entries[0]?.title;

    return (
        <div className='dscv-dlpanel'>
            <div className='dscv-dlhead'>
                {isStalled(download) ? <Warning aria-hidden='true' /> : <Download aria-hidden='true' />}
                {downloadLine(download)}
            </div>
            <DownloadBar entry={download} />
            {download.entries.length > 1 && (
                <ul className='dscv-dllist'>
                    {download.entries.map(entry => (
                        <li key={`${entry.title}|${entry.seasons.join(',')}`}>
                            <div className='dscv-note'>
                                <b>{downloadEntryLabel(entry)}</b> · {downloadLine(entry)}
                            </div>
                            <DownloadBar entry={entry} />
                        </li>
                    ))}
                </ul>
            )}
            {download.entries.length === 1 && entryTitle && (
                <div className='dscv-note dscv-dlname'>{entryTitle}</div>
            )}
        </div>
    );
};

export default DownloadPanel;
