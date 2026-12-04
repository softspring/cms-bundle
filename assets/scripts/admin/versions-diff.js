import {registerFeature} from '@softspring/cms-bundle/scripts/tools.js';

registerFeature('admin_versions_diff', _init);

/* global version1 */
/* global version2 */

async function _init() {
    const target = document.getElementById('json-diff');

    if (!target || typeof version1 === 'undefined' || typeof version2 === 'undefined') {
        return;
    }

    // Load jsondiffpatch only on the diff page: the other admin pages do not need it.
    let diff, format;
    try {
        [{diff}, {format}] = await Promise.all([
            import('jsondiffpatch'),
            import('jsondiffpatch/formatters/html'),
        ]);
    } catch (error) {
        console.error('The versions diff needs the "jsondiffpatch" package.', error);
        target.innerHTML = `
            <div class="ui negative message alert alert-danger">
                <p>The versions diff is not available: the "jsondiffpatch" package is missing.</p>
            </div>
        `;
        return;
    }

    const delta = diff(version1, version2);

    if (delta) {
        const html = format(delta, version1);
        target.innerHTML = html;
    } else {
        target.innerHTML = `
            <div class="ui positive message alert alert-success">
                <div class="header">No differences</div>
                <p>The versions are identic</p>
            </div>
        `;
    }

    const syncScrollElements = document.querySelectorAll('[data-sync-scroll]');

    syncScrollElements.forEach(el => {
        el.addEventListener('scroll', () => {
            const scrollTop = el.scrollTop;
            const scrollLeft = el.scrollLeft;

            syncScrollElements.forEach(otherEl => {
                if (otherEl !== el) {
                    otherEl.scrollTop = scrollTop;
                    otherEl.scrollLeft = scrollLeft;
                }
            });
        });
    });
}
