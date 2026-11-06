import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type ChangeEvent, type FC, useCallback, useMemo, useState } from 'react';

import globalize from 'lib/globalize';

import { bestThatExists, languageName, seasonTiers, upgradeCandidates } from 'jellyboost/grab/helpers';
import { useCancelUpgrade, useGrabTitle, useGrabTitles, useMarkDub, useUpgradeTitle } from 'jellyboost/grab/hooks';
import type { GrabDub, GrabDubMark, GrabKind, GrabTitleSummary } from 'jellyboost/grab/types';

import { kindLabel, titleWithYear } from './labels';

interface Actions {
    busy: boolean
    onUpgrade: (title: GrabTitleSummary, season?: number) => void
    onCancel: (title: GrabTitleSummary) => void
    onMark: (title: GrabTitleSummary, language: string, mark: GrabDubMark) => void
}

const SEEN_KEYS = { yes: 'JellyboostGrabDubSeenYes', none: 'JellyboostGrabDubSeenNone' } as const;
const AUTO = 'auto';

/** Whether a dub exists in one language: what the searches saw, or the administrator's mark. */
const DubSelect: FC<{ title: GrabTitleSummary, dub: GrabDub, labelled: boolean } & Pick<Actions, 'busy' | 'onMark'>> = ({ title, dub, labelled, busy, onMark }) => {
    const onChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        onMark(title, dub.language, value === AUTO ? null : value as GrabDubMark);
    }, [ title, dub.language, onMark ]);

    const name = languageName(dub.language, globalize.getCurrentLocale());
    const seen = globalize.translate(dub.seen ? SEEN_KEYS[dub.seen] : 'JellyboostGrabDubSeenUnknown');
    return (
        <TextField
            select size='small' variant='standard' disabled={busy} value={dub.mark ?? AUTO} onChange={onChange}
            label={labelled ? name : undefined}
            slotProps={{ htmlInput: { 'aria-label': globalize.translate('JellyboostGrabDubOf', name) } }}
        >
            <MenuItem value={AUTO}>{globalize.translate('JellyboostGrabDubAuto', seen)}</MenuItem>
            <MenuItem value='exists'>{globalize.translate('JellyboostGrabDubExists')}</MenuItem>
            <MenuItem value='none'>{globalize.translate('JellyboostGrabDubNone')}</MenuItem>
        </TextField>
    );
};

const DubSelects: FC<{ title: GrabTitleSummary } & Pick<Actions, 'busy' | 'onMark'>> = ({ title, busy, onMark }) => {
    const dubs = title.dubs ?? [];
    return (
        <Stack spacing={1}>
            {dubs.map(dub => (
                <DubSelect key={dub.language} title={title} dub={dub} labelled={dubs.length > 1} busy={busy} onMark={onMark} />
            ))}
        </Stack>
    );
};

const SeasonUpgrades: FC<{ title: GrabTitleSummary } & Pick<Actions, 'busy' | 'onUpgrade'>> = ({ title, busy, onUpgrade }) => {
    const detail = useGrabTitle(title.id, true);

    if (detail.isError) return <Alert severity='error'>{detail.error.message}</Alert>;
    if (!detail.data) return null;

    const seasons = seasonTiers(detail.data.episodes);
    return (
        <Stack sx={{ pl: 6, py: 1 }}>
            {seasons.map(season => (
                <SeasonUpgradeRow key={season.season} title={title} season={season.season} tierLabel={season.tierLabel} better={season.tier > 1} busy={busy} onUpgrade={onUpgrade} />
            ))}
        </Stack>
    );
};

interface SeasonUpgradeRowProps extends Pick<Actions, 'busy' | 'onUpgrade'> {
    title: GrabTitleSummary
    season: number
    tierLabel: string
    /** Not tier 1 yet. */
    better: boolean
}

const SeasonUpgradeRow: FC<SeasonUpgradeRowProps> = ({ title, season, tierLabel, better, busy, onUpgrade }) => {
    const upgrade = useCallback(() => onUpgrade(title, season), [ title, season, onUpgrade ]);

    return (
        <Stack direction='row' spacing={2} sx={{ alignItems: 'center', py: 0.5 }}>
            <Typography variant='body2' sx={{ minWidth: '9ch' }}>{globalize.translate('JellyboostGrabSeasonN', season)}</Typography>
            <Typography variant='body2' color='text.secondary' sx={{ flex: 1 }}>{tierLabel}</Typography>
            {better && (
                <Button size='small' variant='outlined' disabled={busy} onClick={upgrade}>
                    {globalize.translate('JellyboostGrabFindBetter')}
                </Button>
            )}
        </Stack>
    );
};

const UpgradeRow: FC<{ title: GrabTitleSummary } & Actions> = ({ title, busy, onUpgrade, onCancel, onMark }) => {
    const [ open, setOpen ] = useState(false);
    const toggle = useCallback(() => setOpen(prev => !prev), []);
    const upgrade = useCallback(() => onUpgrade(title), [ title, onUpgrade ]);
    const cancel = useCallback(() => onCancel(title), [ title, onCancel ]);
    const series = title.kind === 'series';
    const best = bestThatExists(title);

    return (
        <>
            <TableRow hover sx={{ '& > td': { borderBottom: open ? 'unset' : undefined } }}>
                <TableCell padding='checkbox'>
                    {series && (
                        <IconButton size='small' aria-label={globalize.translate('JellyboostGrabSeasons')} aria-expanded={open} onClick={toggle}>
                            {open ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
                        </IconButton>
                    )}
                </TableCell>
                <TableCell sx={{ maxWidth: 320, overflowWrap: 'anywhere' }}>{titleWithYear(title.name, title.year)}</TableCell>
                <TableCell>{kindLabel(title.kind)}</TableCell>
                <TableCell>{best ? globalize.translate('JellyboostGrabBestThatExists', title.tierLabel) : title.tierLabel}</TableCell>
                <TableCell><DubSelects title={title} busy={busy} onMark={onMark} /></TableCell>
                <TableCell>
                    {title.upgradeRequested > 0 && (
                        <Typography variant='caption' color='text.secondary'>
                            {globalize.translate('JellyboostGrabUpgradeRequested', title.upgradeRequested)}
                        </Typography>
                    )}
                </TableCell>
                <TableCell>
                    <Stack direction='row' useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        {!best && (
                            <Button size='small' variant='outlined' disabled={busy} onClick={upgrade}>
                                {globalize.translate('JellyboostGrabFindBetter')}
                            </Button>
                        )}
                        {title.upgradeRequested > 0 && (
                            <Button size='small' variant='outlined' disabled={busy} onClick={cancel}>
                                {globalize.translate('ButtonCancel')}
                            </Button>
                        )}
                    </Stack>
                </TableCell>
            </TableRow>
            {series && (
                <TableRow>
                    <TableCell colSpan={7} sx={{ py: 0 }}>
                        <Collapse in={open} timeout='auto' unmountOnExit>
                            <SeasonUpgrades title={title} busy={busy} onUpgrade={onUpgrade} />
                        </Collapse>
                    </TableCell>
                </TableRow>
            )}
        </>
    );
};

/** Titles with a file below the best tier. Nothing is upgraded automatically unless the setting is on. */
export const UpgradesSection: FC = () => {
    const [ kind, setKind ] = useState<GrabKind | ''>('');
    const [ query, setQuery ] = useState('');
    const titles = useGrabTitles();
    const upgrade = useUpgradeTitle();
    const cancel = useCancelUpgrade();
    const mark = useMarkDub();
    const { mutate: upgradeTitle } = upgrade;
    const { mutate: markDub } = mark;
    const { mutate: cancelTitleUpgrade } = cancel;

    const onKind = useCallback((e: ChangeEvent<HTMLInputElement>) => setKind(e.target.value as GrabKind | ''), []);
    const onQuery = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value), []);
    const onUpgrade = useCallback((title: GrabTitleSummary, season?: number) => upgradeTitle({ id: title.id, season }), [ upgradeTitle ]);
    const onCancel = useCallback((title: GrabTitleSummary) => cancelTitleUpgrade(title.id), [ cancelTitleUpgrade ]);
    const onMark = useCallback((title: GrabTitleSummary, language: string, value: GrabDubMark) => markDub({ id: title.id, language, mark: value }), [ markDub ]);

    const rows = useMemo(() => upgradeCandidates(titles.data ?? [], kind, query), [ titles.data, kind, query ]);
    const busy = upgrade.isPending || cancel.isPending || mark.isPending;
    const error = upgrade.error ?? cancel.error ?? mark.error ?? (titles.isError ? titles.error : null);

    return (
        <Stack spacing={2}>
            <Typography color='text.secondary'>{globalize.translate('JellyboostGrabUpgradesHelp')}</Typography>
            <Typography variant='body2' color='text.secondary'>{globalize.translate('JellyboostGrabDubHelp')}</Typography>
            <Stack direction='row' spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
                <TextField select size='small' label={globalize.translate('LabelType')} value={kind} onChange={onKind} sx={{ minWidth: 160 }}>
                    <MenuItem value=''>{globalize.translate('All')}</MenuItem>
                    <MenuItem value='movie'>{globalize.translate('Movie')}</MenuItem>
                    <MenuItem value='series'>{globalize.translate('Series')}</MenuItem>
                </TextField>
                <TextField size='small' type='search' label={globalize.translate('Search')} value={query} onChange={onQuery} sx={{ minWidth: 220 }} />
            </Stack>
            {error && <Alert severity='error'>{error.message}</Alert>}
            {upgrade.isSuccess && <Alert severity='success' onClose={upgrade.reset}>{globalize.translate('JellyboostGrabUpgradeQueued', upgrade.data.items)}</Alert>}
            {cancel.isSuccess && <Alert severity='success' onClose={cancel.reset}>{globalize.translate('JellyboostGrabUpgradeCancelled', cancel.data.items)}</Alert>}
            {rows.length === 0 ? (
                !titles.isPending && <Typography color='text.secondary'>{globalize.translate('JellyboostGrabNoUpgrades')}</Typography>
            ) : (
                <TableContainer>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell />
                                <TableCell>{globalize.translate('LabelName')}</TableCell>
                                <TableCell>{globalize.translate('LabelType')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColQuality')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostGrabColDubs')}</TableCell>
                                <TableCell>{globalize.translate('LabelStatus')}</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {rows.map(title => (
                                <UpgradeRow key={title.id} title={title} busy={busy} onUpgrade={onUpgrade} onCancel={onCancel} onMark={onMark} />
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
            )}
        </Stack>
    );
};
