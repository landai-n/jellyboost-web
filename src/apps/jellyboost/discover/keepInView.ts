/**
 * Scrolls a sideways chip row so its selected chip is in view: centred, but never past its start when
 * the row is narrower than the chip.
 */
export function keepInView(row: HTMLElement | null): void {
    const chip = row?.querySelector<HTMLElement>('.selected');
    if (!row || !chip) return;
    row.scrollLeft = Math.min(chip.offsetLeft, chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2);
}
