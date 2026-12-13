import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useCallback } from 'react';

import Loading from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import globalize from 'lib/globalize';

import { languagesAdminApi } from 'jellyboost/languages/client';
import { formatWhen, isTaskBusy, languageLabel, taskStateKey, type LanguagesStatus } from 'jellyboost/languages/status';

import { Section } from './Section';

const QUERY_KEY = [ 'JellyboostLanguages', 'status' ];

const LanguagesTable: FC<{ status: LanguagesStatus, locale: string }> = ({ status, locale }) => {
    if (!status.languages.length) return <Typography color='text.secondary'>{globalize.translate('JellyboostLanguagesNone')}</Typography>;

    return (
        <TableContainer component={Paper} variant='outlined'>
            <Table size='small'>
                <TableHead>
                    <TableRow>
                        <TableCell>{globalize.translate('JellyboostLanguagesColLanguage')}</TableCell>
                        <TableCell>{globalize.translate('JellyboostLanguagesColReaders')}</TableCell>
                        <TableCell align='right'>{globalize.translate('JellyboostLanguagesColTranslated')}</TableCell>
                        <TableCell align='right'>{globalize.translate('JellyboostLanguagesColMissing')}</TableCell>
                        <TableCell>{globalize.translate('JellyboostLanguagesColLastFetched')}</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {status.languages.map(l => (
                        <TableRow key={l.language} hover>
                            <TableCell sx={{ fontWeight: 600 }}>{languageLabel(l.language, locale)}</TableCell>
                            <TableCell sx={{ overflowWrap: 'anywhere' }}>{l.userNames.join(', ')}</TableCell>
                            <TableCell align='right'>{l.translatedItems.toLocaleString(locale)}</TableCell>
                            <TableCell align='right'>{l.missingItems.toLocaleString(locale)}</TableCell>
                            <TableCell>{formatWhen(l.lastFetchedAt, locale)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

const UnderstoodTable: FC<{ status: LanguagesStatus, locale: string }> = ({ status, locale }) => {
    if (!status.otherUnderstoodLanguages.length) {
        return <Typography color='text.secondary'>{globalize.translate('JellyboostLanguagesUnderstoodNone')}</Typography>;
    }

    const household = status.householdLanguages.map(code => languageLabel(code, locale)).join(', ');
    return (
        <Stack spacing={1}>
            <Typography>{globalize.translate('JellyboostLanguagesUnderstoodIntro', household)}</Typography>
            <TableContainer component={Paper} variant='outlined'>
                <Table size='small'>
                    <TableHead>
                        <TableRow>
                            <TableCell>{globalize.translate('JellyboostLanguagesColLanguage')}</TableCell>
                            <TableCell>{globalize.translate('JellyboostLanguagesColPeople')}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {status.otherUnderstoodLanguages.map(l => (
                            <TableRow key={l.language} hover>
                                <TableCell sx={{ fontWeight: 600 }}>{languageLabel(l.language, locale)}</TableCell>
                                <TableCell sx={{ overflowWrap: 'anywhere' }}>{l.userNames.join(', ')}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Stack>
    );
};

/** Dashboard > Jellyboost > Languages: where the translations stand per language, "Fetch now", and the languages no tier looks for. */
const LanguagesPage: FC = () => {
    const locale = globalize.getCurrentLocale() ?? 'en-us';
    const queryClient = useQueryClient();
    const status = useQuery({
        queryKey: QUERY_KEY,
        queryFn: () => languagesAdminApi.status(),
        // follow a running fetch until it ends
        refetchInterval: query => (isTaskBusy(query.state.data?.task) ? 3000 : false)
    });
    const fetchNow = useMutation({
        mutationFn: () => languagesAdminApi.fetchNow(),
        onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    });
    const { mutate } = fetchNow;
    const onFetch = useCallback(() => mutate(), [ mutate ]);

    if (status.isPending) return <Loading />;

    const data = status.data;
    const task = data?.task;
    const lastRun = task ? formatWhen(task.lastRunEnd, locale) : '';

    return (
        <Page
            id='jellyboostLanguagesPage'
            title={globalize.translate('JellyboostLanguagesTitle')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={4}>
                    <Stack spacing={1}>
                        <Typography variant='h1'>{globalize.translate('JellyboostLanguagesTitle')}</Typography>
                        <Typography>{globalize.translate('JellyboostLanguagesIntro')}</Typography>
                        {data && data.libraryLanguages.length > 0 && (
                            <Typography color='text.secondary'>
                                {globalize.translate('JellyboostLanguagesLibrary', data.libraryLanguages.map(code => languageLabel(code, locale)).join(', '))}
                            </Typography>
                        )}
                    </Stack>

                    {status.isError && <Alert severity='error'>{status.error.message}</Alert>}

                    {data && (
                        <Section title={globalize.translate('JellyboostLanguagesMetadata')}>
                            <Stack direction='row' spacing={2} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                <Button onClick={onFetch} disabled={fetchNow.isPending || isTaskBusy(task)}>
                                    {globalize.translate('JellyboostLanguagesFetchNow')}
                                </Button>
                                {task && <Typography variant='body2' color='text.secondary'>{globalize.translate(taskStateKey(task), lastRun)}</Typography>}
                            </Stack>
                            {fetchNow.isError && <Alert severity='error'>{fetchNow.error.message}</Alert>}
                            <LanguagesTable status={data} locale={locale} />
                        </Section>
                    )}

                    {data && (
                        <Section title={globalize.translate('JellyboostLanguagesUnderstood')}>
                            <UnderstoodTable status={data} locale={locale} />
                        </Section>
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

export default LanguagesPage;
