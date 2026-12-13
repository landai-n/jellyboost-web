import Explore from '@mui/icons-material/Explore';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import React from 'react';

import ListItemLink from 'components/ListItemLink';
import globalize from 'lib/globalize';

/** Discover, under Home and Favorites in the modern layout's drawer. */
const DiscoverDrawerItem = () => (
    <ListItem disablePadding>
        <ListItemLink to='/discover'>
            <ListItemIcon>
                <Explore />
            </ListItemIcon>
            <ListItemText primary={globalize.translate('JellyboostDiscover')} />
        </ListItemLink>
    </ListItem>
);

export default DiscoverDrawerItem;
