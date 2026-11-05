import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { type ServiceInfo, versionDiffers } from 'jellyboost/services/api';
import { servicesApi } from 'jellyboost/services/client';

import { Section } from './Section';

const ServiceRow: FC<{ service: ServiceInfo }> = ({ service }) => (
    <TableRow>
        <TableCell>{service.name}</TableCell>
        <TableCell>{service.url}</TableCell>
        <TableCell>{service.version ?? '–'}</TableCell>
        <TableCell>
            <Typography component='span' variant='body2' color={service.reachable ? 'success.main' : 'error'}>
                {globalize.translate(service.reachable ? 'JellyboostAdminServiceReachable' : 'JellyboostAdminServiceUnreachable')}
            </Typography>
        </TableCell>
        <TableCell>{new Date(service.lastSeen).toLocaleString()}</TableCell>
    </TableRow>
);

/** The services that announced themselves to Jellyboost (read-only): jellyboost-grab among them. */
const ServicesSection: FC = () => {
    const { data, isPending, isError } = useQuery({
        queryKey: [ 'JellyboostServices' ],
        queryFn: () => servicesApi.list(),
        refetchInterval: 30_000
    });
    const mismatched = (data ?? []).filter(versionDiffers);

    return (
        <Section title={globalize.translate('JellyboostAdminServices')}>
            <Typography>{globalize.translate('JellyboostAdminServicesHelp')}</Typography>
            {isError && <Alert severity='error'>{globalize.translate('JellyboostAdminServicesError')}</Alert>}
            {mismatched.map(s => (
                <Alert key={s.name} severity='warning'>
                    {globalize.translate('JellyboostAdminServiceVersion', s.name, s.version ?? '', s.expectedVersion ?? '')}
                </Alert>
            ))}
            {!isPending && !isError && (data?.length ?? 0) === 0 && (
                <Alert severity='info'>{globalize.translate('JellyboostAdminServicesNone')}</Alert>
            )}
            {(data?.length ?? 0) > 0 && (
                <Stack>
                    <Table size='small'>
                        <TableHead>
                            <TableRow>
                                <TableCell>{globalize.translate('JellyboostAdminServiceName')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminServiceUrl')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminServiceVersionHeader')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminServiceState')}</TableCell>
                                <TableCell>{globalize.translate('JellyboostAdminServiceLastSeen')}</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {data!.map(s => <ServiceRow key={s.name} service={s} />)}
                        </TableBody>
                    </Table>
                </Stack>
            )}
        </Section>
    );
};

export default ServicesSection;
