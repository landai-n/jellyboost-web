import toast from 'components/toast/toast';
import globalize from 'lib/globalize';

import { keepForeverStore } from 'jellyboost/prune/keepForever';
import { supportsKeepForever } from 'jellyboost/prune/keepForeverStore';

/** Presses the button of a title: the change shows at once, a refusal is undone and said in a toast. */
export async function toggleKeepForever(itemId: string): Promise<void> {
    const wasKept = keepForeverStore.get(itemId)?.kept === true;
    try {
        await keepForeverStore.toggle(itemId);
    } catch (e) {
        console.error('[keep forever] could not change', e);
        toast(globalize.translate(wasKept ? 'JellyboostKeptForeverRemoveFailed' : 'JellyboostKeepForeverFailed'));
    }
}

export const KEEP_COMMAND = 'jellyboostkeepforever';
export const RELEASE_COMMAND = 'jellyboostunkeepforever';

export interface KeepForeverMenuCommand {
    name: string
    id: string
    icon: string
}

/**
 * The entries of a "…" menu: "Keep forever" and/or "Stop keeping forever" for the titles among `ids`, only for people who
 * may change it. Empty when the server has no such feature. One batched read, shared with the buttons.
 */
export async function keepForeverMenuCommands(ids: string[]): Promise<KeepForeverMenuCommand[]> {
    try {
        await keepForeverStore.load(ids);
    } catch {
        return [];
    }
    const { keep, release } = keepForeverStore.options(ids);
    const commands: KeepForeverMenuCommand[] = [];
    if (keep) commands.push({ name: globalize.translate('JellyboostKeepForever'), id: KEEP_COMMAND, icon: 'all_inclusive' });
    if (release) commands.push({ name: globalize.translate('JellyboostStopKeepingForever'), id: RELEASE_COMMAND, icon: 'all_inclusive' });
    return commands;
}

/** The menu of one item: nothing for items that cannot be kept (episodes, people, folders). */
export const keepForeverItemCommands = (item: { Id?: string | null, Type?: string | null }): Promise<KeepForeverMenuCommand[]> =>
    item.Id && supportsKeepForever(item.Type) ? keepForeverMenuCommands([ item.Id ]) : Promise.resolve([]);

/** Runs one of the commands above on `ids`. Returns false when `command` is not one of them. */
export async function runKeepForeverCommand(command: string, ids: string[]): Promise<boolean> {
    if (command !== KEEP_COMMAND && command !== RELEASE_COMMAND) return false;

    const { failed } = await keepForeverStore.setMany(ids, command === KEEP_COMMAND);
    if (failed > 0) {
        toast(globalize.translate(command === KEEP_COMMAND ? 'JellyboostKeepForeverFailed' : 'JellyboostKeptForeverRemoveFailed'));
    }
    return true;
}
