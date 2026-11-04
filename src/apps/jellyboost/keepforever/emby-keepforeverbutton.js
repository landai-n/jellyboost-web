import globalize from 'lib/globalize';
import EmbyButtonPrototype from 'elements/emby-button/emby-button';

import { keepForeverStore } from 'jellyboost/prune/keepForever';
import { keepForeverView } from 'jellyboost/prune/notices';

import { toggleKeepForever } from './actions';
import './keepforever.scss';

/**
 * `<button is="emby-keepforeverbutton" data-id="…">`: the ∞ button next to the heart. It lights up like the heart when the
 * title is kept forever, is a read-only indicator for people who may not change it, and is hidden when there is nothing to
 * show. Its state comes from the shared store (one batched request for the whole page).
 */

function render(button) {
    const reading = keepForeverStore.reading(button.getAttribute('data-id'));
    const view = keepForeverView(reading);
    const icon = button.querySelector('.material-icons');

    if (view === 'hidden') {
        button.style.display = 'none';
        return;
    }

    const kept = reading.kept;
    button.style.display = '';
    button.classList.toggle('ratingbutton-withrating', kept);
    if (icon) {
        icon.classList.toggle('ratingbutton-icon-withrating', kept);
    }

    const readOnly = view === 'label';
    button.classList.toggle('jellyboost-keepforever-readonly', readOnly);
    if (readOnly) {
        button.setAttribute('aria-disabled', 'true');
        button.removeAttribute('aria-pressed');
        button.title = globalize.translate(reading.inherited ? 'JellyboostKeptForeverWithSeries' : 'JellyboostKeptForever');
    } else {
        button.removeAttribute('aria-disabled');
        button.setAttribute('aria-pressed', String(kept));
        button.title = globalize.translate(kept ? 'JellyboostKeptForever' : 'JellyboostKeepForever');
    }
    button.setAttribute('aria-label', button.title);
}

function onClick(e) {
    // like the heart: the card or the row behind it must not navigate
    e.stopPropagation();
    e.preventDefault();

    const button = this;
    if (button.classList.contains('jellyboost-keepforever-readonly')) {
        return;
    }
    toggleKeepForever(button.getAttribute('data-id'));
}

const EmbyKeepForeverButtonPrototype = Object.create(EmbyButtonPrototype);

EmbyKeepForeverButtonPrototype.attachedCallback = function () {
    if (EmbyButtonPrototype.attachedCallback) {
        EmbyButtonPrototype.attachedCallback.call(this);
    }

    this.detachKeepForever?.();
    const id = this.getAttribute('data-id');
    if (!id) {
        return;
    }

    this.addEventListener('click', onClick);
    const unwatch = keepForeverStore.watch(id, () => render(this));
    this.detachKeepForever = () => {
        this.removeEventListener('click', onClick);
        unwatch();
        this.detachKeepForever = null;
    };
    render(this);
};

EmbyKeepForeverButtonPrototype.detachedCallback = function () {
    if (EmbyButtonPrototype.detachedCallback) {
        EmbyButtonPrototype.detachedCallback.call(this);
    }

    this.detachKeepForever?.();
};

document.registerElement('emby-keepforeverbutton', {
    prototype: EmbyKeepForeverButtonPrototype,
    extends: 'button'
});
