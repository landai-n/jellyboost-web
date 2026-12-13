import Explore from '@mui/icons-material/Explore';
import Button from '@mui/material/Button/Button';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';

import globalize from 'lib/globalize';

/** Discover, among the library links of the modern layout's toolbar. */
const DiscoverNavButton = () => {
    const { pathname } = useLocation();

    return (
        <Button
            variant='text'
            color={pathname.startsWith('/discover') ? 'primary' : 'inherit'}
            startIcon={<Explore />}
            component={Link}
            to='/discover'
        >
            {globalize.translate('JellyboostDiscover')}
        </Button>
    );
};

export default DiscoverNavButton;
