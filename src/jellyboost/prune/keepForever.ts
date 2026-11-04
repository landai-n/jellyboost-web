import { queryClient } from 'utils/query/queryClient';

import { pruneApi, pruneSessionKey } from './client';
import { createKeepForeverStore } from './keepForeverStore';

/** The query key the details page and the dashboard read ('JellyboostPrune' in `hooks.ts`). */
const QUERY_KEY = 'JellyboostPrune';

/** The "Keep forever" states of the buttons of cards, lists, menus and the details page, shared by the whole app. */
export const keepForeverStore = createKeepForeverStore({
    fetchStates: ids => pruneApi.keepForeverStates(ids),
    setKeep: id => pruneApi.setKeepForever(id),
    removeKeep: id => pruneApi.removeKeepForever(id),
    sessionKey: pruneSessionKey,
    onChanged: () => { void queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ] }); }
});
