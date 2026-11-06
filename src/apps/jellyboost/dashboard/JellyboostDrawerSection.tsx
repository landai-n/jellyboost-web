import Download from '@mui/icons-material/Download';
import Explore from '@mui/icons-material/Explore';
import Inventory2 from '@mui/icons-material/Inventory2';
import Translate from '@mui/icons-material/Translate';
import Tune from '@mui/icons-material/Tune';
import Schedule from '@mui/icons-material/Schedule';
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
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/grab'>
                <ListItemIcon>
                    <Download />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostGrabTitle')} />
            </ListItemLink>
        </ListItem>
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/grab/settings'>
                <ListItemIcon>
                    <Tune />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostGrabSettingsTitle')} />
            </ListItemLink>
        </ListItem>
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/archive'>
                <ListItemIcon>
                    <Inventory2 />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostArchiveTitle')} />
            </ListItemLink>
        </ListItem>
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/prune'>
                <ListItemIcon>
                    <Schedule />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostPruneTitle')} />
            </ListItemLink>
        </ListItem>
        <ListItem disablePadding>
            <ListItemLink to='/dashboard/jellyboost/languages'>
                <ListItemIcon>
                    <Translate />
                </ListItemIcon>
                <ListItemText primary={globalize.translate('JellyboostLanguagesTitle')} />
            </ListItemLink>
        </ListItem>
    </List>
);

export default JellyboostDrawerSection;
