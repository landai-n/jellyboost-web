import CheckCircle from '@mui/icons-material/CheckCircle';
import React, { type FC, useEffect } from 'react';

/** How long a confirmation stays. */
const SHOW_MS = 4000;

/** A confirmation pill at the bottom of the dialog ("Requested 2 seasons"); it goes away on its own. */
const Snackbar: FC<{ message: string, onDone: () => void }> = ({ message, onDone }) => {
    useEffect(() => {
        const timer = setTimeout(onDone, SHOW_MS);
        return () => clearTimeout(timer);
    }, [ message, onDone ]);

    return (
        <div className='jbd-snackbar' role='status'>
            <CheckCircle aria-hidden='true' />
            {message}
        </div>
    );
};

export default Snackbar;
