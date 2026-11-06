import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import React, { type FC, useMemo } from 'react';

import globalize from 'lib/globalize';

import { recentEvents, summarizeEventData } from 'jellyboost/grab/helpers';
import { useGrabEvents, useGrabTitles } from 'jellyboost/grab/hooks';
import { formatDateTime } from 'jellyboost/locale';

/** The last 100 things grab did, newest first, with the title names from the titles list. */
export const EventsSection: FC = () => {
    const events = useGrabEvents();
    const titles = useGrabTitles();

    const names = useMemo(() => new Map((titles.data ?? []).map(t => [ t.id, t.name ])), [ titles.data ]);
    const rows = useMemo(() => recentEvents(events.data ?? []), [ events.data ]);

    if (events.isError) return <Alert severity='error'>{events.error.message}</Alert>;
    if (rows.length === 0) return events.isPending ? null : <Typography color='text.secondary'>{globalize.translate('JellyboostGrabNoEvents')}</Typography>;

    return (
        <Stack>
            <TableContainer>
                <Table size='small'>
                    <TableHead>
                        <TableRow>
                            <TableCell>{globalize.translate('JellyboostGrabColTime')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostGrabColEvent')}</TableCell>
                            <TableCell>{globalize.translate('LabelTitle')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostGrabColDetails')}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {rows.map(event => (
                            <TableRow key={event.id} hover>
                                <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(event.at)}</TableCell>
                                <TableCell>{event.kind}</TableCell>
                                <TableCell sx={{ maxWidth: 240, overflowWrap: 'anywhere' }}>
                                    {event.titleId === null ? '' : names.get(event.titleId) ?? `#${event.titleId}`}
                                </TableCell>
                                <TableCell sx={{ overflowWrap: 'anywhere' }}>
                                    <Typography variant='caption' color='text.secondary'>{summarizeEventData(event.data)}</Typography>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Stack>
    );
};
