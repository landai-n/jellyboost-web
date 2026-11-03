import Explore from '@mui/icons-material/Explore';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import React from 'react';

import ListItemLink from 'components/ListItemLink';
import globalize from 'lib/globalize';

/** The "Jellyboost" group of the dashboard menu. */
const JellyboostDrawerSection = () => (
    <List
        aria-labelledby='jellyboost-subheader'
        subheader={
            <ListSubheader component='div' id='jellyboost-subheader'>
                {globalize.translate('JellyboostAdminGroup')}
            </ListSubheader>
        }
    >
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/discover'>
                <ListItemIcon>
                    <Explore />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostAdminDiscoverTitle')} />
            </ListItemLink>
        </ListItem>
    </List>
);

export default JellyboostDrawerSection;
