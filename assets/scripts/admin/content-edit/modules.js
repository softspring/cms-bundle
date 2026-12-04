// let collectionFormTypeDebug = true;

import {filterCurrentFilterElements} from './filter-preview.js';
import {getCollectionLastIndex} from '@softspring/collection-form-type/scripts/collection-form-type.js';
import {registerFeature, showAlert} from '@softspring/cms-bundle/scripts/tools.js';
import {getBootstrap} from '@softspring/cms-bundle/scripts/bootstrap.js';

registerFeature('admin_content_edit_modules', _init);

/**
 * Init behaviour
 * @private
 */
function _init() {

    checkEmptyModules();

    // close module edit form
    document.addEventListener('click', function (event) {
        if (!event.target || !event.target.hasAttribute('data-cms-module-form-close')) return;
        event.preventDefault();
        event.stopPropagation();
        allLostFocus();
    });

    // on module focus get focus
    document.addEventListener('click', function (event) {
        // prevent focus on close button
        if (event.target && (event.target.hasAttribute('data-cms-module-form-close') || event.target.matches('[data-collection-action=delete]'))) {
            if (event.target.matches('[data-collection-action=delete]')) {
                allLostFocus();
                checkEmptyModules();
            }
            return;
        }

        for (let i = 0; i < event.composedPath().length; i++) {
            if (event.composedPath()[i] instanceof Element && event.composedPath()[i].matches('.cms-module')) {
                moduleFocus(event.composedPath()[i]);
                return;
            }
        }
    });

    document.addEventListener("collection.node.insert.after", function (event) { // (1)
        var module = event.target.querySelector('.cms-module');
        if (module) {
            moduleFocus(module);
        }
        filterCurrentFilterElements();
        checkEmptyModules();
    });

    document.addEventListener("collection.node.add.after", function (event) { // (1)
        var module = event.target.querySelector('.cms-module');
        if (module) {
            moduleFocus(module);
        }
        filterCurrentFilterElements();
        checkEmptyModules();
    });

    document.addEventListener("collection.node.duplicate.after", function (event) { // (1)
        var module = event.target.querySelector('.cms-module');
        if (module) {
            moduleFocus(module);
        }
        filterCurrentFilterElements();
        checkEmptyModules();
    });

    document.addEventListener("collection.node.copy.after", function () { // (1)
        showAlert('Copied to clipboard!', 'secondary', 800);
    });

    document.addEventListener("collection.node.copy.prepare", function (event) { // (1)
        let data = event.toArray();
        data.source = 'softspring/cms-bundle';
        // add md5 hash of the data
        event.data(data);
    });

    document.addEventListener("collection.node.paste.validate", function (event) { // (1)
        let data = event.toArray();

        if (!data || !data.source || data.source !== 'softspring/cms-bundle') {
            event.data(null);
            return;
        }

        let htmlContent = data.content;

        // find any data-module-id attribute in the html content
        const moduleIdRegex = /data-module-id="([^"]+)"/g;
        // get differnt values of data-module-id
        const moduleIds = new Set();
        let match;
        while ((match = moduleIdRegex.exec(htmlContent)) !== null) {
            moduleIds.add(match[1]);
        }

        let collection = event.pasteDestination();
        let collectionModulesAllowed = collection.dataset.modulesAllowed.split(',');
        // check if all modules are allowed in the collection
        for (let moduleId of moduleIds) {
            if (!collectionModulesAllowed.includes(moduleId)) {
                showAlert('The module "' + moduleId + '" is not allowed in this collection.', 'danger', 5000);
                event.data(null);
                return;
            }
        }

        // check if the collection is inside another collection with data-modules-allowed attribute
        while (collection.parentNode.closest('[data-modules-allowed]') !== null) {
            collection = collection.parentNode.closest('[data-modules-allowed]');
            collectionModulesAllowed = collection.dataset.modulesAllowed.split(',');
            // check if all modules are allowed in the collection
            for (let moduleId of moduleIds) {
                if (!collectionModulesAllowed.includes(moduleId)) {
                    showAlert('The module "' + moduleId + '" is not allowed in this collection.', 'danger', 5000);
                    event.data(null);
                    return;
                }
            }
        }

        // content is valid and can be pasted
        event.data(data);
    });

    document.addEventListener("collection.node.paste.after", function (event) { // (1)
        var module = event.target.querySelector('.cms-module');
        if (module) {
            moduleFocus(module);
        }
        filterCurrentFilterElements();
        checkEmptyModules();
    });

    const prototypesModal = document.getElementById('module_prototypes_collection_modal');
    let modulesCollection;
    let modulesCollectionInsertIndex;
    let insertElement;
    let moduleSelectionLocked = false;
    let modalPromise;

    const closePrototypesModal = function () {
        if (!prototypesModal) {
            return;
        }

        modalPromise ??= getBootstrap().then(({Modal}) => Modal.getOrCreateInstance(prototypesModal));
        modalPromise.then((modal) => modal.hide()).catch(() => {
            moduleSelectionLocked = false;
        });
    };

    // A new module selection must wait until Bootstrap has completed hiding the
    // previous modal. Otherwise its show/hide transitions can lose the target
    // collection and the click never creates a collection node.
    document.addEventListener('click', function (event) {
        const thumbnail = event.target instanceof Element && event.target.closest('#module_prototypes_collection_modal [data-collection-action=insert]');
        if (!thumbnail || !moduleSelectionLocked) {
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);

    prototypesModal && prototypesModal.addEventListener('show.bs.modal', function (event) {
        insertElement = event.relatedTarget;

        insertElement.classList.add('selected');

        if (insertElement.dataset.collectionTarget !== undefined) {
            modulesCollection = document.getElementById(insertElement.dataset.collectionTarget);
        } else {
            modulesCollection = insertElement.closest('[data-collection=collection]');
        }

        // get collection elements
        const nodeRow = insertElement.closest('[data-collection=node]');
        const modulesAllowed = modulesCollection.dataset.modulesAllowed.split(',');

        // let action = 'Add';
        modulesCollectionInsertIndex = null;
        if (insertElement.matches('[data-collection-position=after]')) {
            // action = 'Insert after';
            modulesCollectionInsertIndex = nodeRow ? nodeRow.dataset.collectionIndex : null;
        } else if (insertElement.matches('[data-collection-position=before]')) {
            // action = 'Insert before';
            modulesCollectionInsertIndex = nodeRow ? nodeRow.dataset.collectionIndex : null;
        }

        // hide not allowed modules
        prototypesModal.querySelectorAll('[data-module-id]').forEach((el) => modulesAllowed.includes(el.dataset.moduleId) ? el.parentElement.classList.remove('d-none') : el.parentElement.classList.add('d-none'));

        prototypesModal.querySelectorAll('.modal-modules-group').forEach(function (modulesGroup) {
            if (modulesGroup.querySelectorAll('.modal-module:not(.d-none)').length) {
                modulesGroup.classList.remove('d-none');
            } else {
                modulesGroup.classList.add('d-none');
            }
        });
    });

    prototypesModal && prototypesModal.addEventListener('hide.bs.modal', function () {
        if (prototypesModal.contains(document.activeElement)) {
            document.activeElement.blur();
        }

        [...document.getElementsByClassName('insert-module')].forEach((element) => element.classList.remove('selected'));
        // insertElement.classList.remove('selected');
    });

    prototypesModal && prototypesModal.addEventListener('hidden.bs.modal', function () {
        moduleSelectionLocked = false;
        if (insertElement && document.contains(insertElement)) {
            insertElement.focus({preventScroll: true});
        }
    });

    /**
     * @param {CollectionEvent} event
     */
    document.addEventListener("collection.node.insert.before", function (event) {
        if (modulesCollection) {
            event.collection(modulesCollection);
            event.position(modulesCollectionInsertIndex !== null ? modulesCollectionInsertIndex : getCollectionLastIndex(modulesCollection) + 1);
        } else if (event.target && event.target.dataset.collectionTarget !== undefined) {
            modulesCollection = document.getElementById(event.target.dataset.collectionTarget);
        } else {
            throw new Error('No collection target found for module');
        }

        const moduleThumbnail = event._originEvent.target;
        let prototype = moduleThumbnail.dataset.prototype ?? moduleThumbnail.dataset.collectionPrototype;
        // COLLECTION
        // version_create_form_data_main_1_modules_0
        // version_create_form[data][main][1][modules][0]
        // PROTOTYPE
        // version_create_form_module_prototypes_collection____MODULE____class
        // version_create_form[module_prototypes_collection][___MODULE___]
        // RESULT
        // version_create_form_data_main_1_modules_0_modules_0_class
        // version_create_form[data][main][1][modules][0][modules][0][class]
        prototype = prototype.replace(new RegExp('version_create_form_module_prototypes_collection', 'g'), modulesCollection.id);
        prototype = prototype.replace(new RegExp('version_create_form\\[module_prototypes_collection\\]', 'g'), modulesCollection.dataset.fullName);
        event.prototype(prototype);

        // reset variables
        modulesCollection = null;
        modulesCollectionInsertIndex = null;

        moduleSelectionLocked = true;
        closePrototypesModal();
    });

    /**
     * @param {CollectionEvent} event
     */
    document.addEventListener("collection.node.paste.before", function (event) {
        if (modulesCollection) {
            event.collection(modulesCollection);
            event.position(modulesCollectionInsertIndex !== null ? modulesCollectionInsertIndex : getCollectionLastIndex(modulesCollection) + 1);
        } else if (event.target && event.target.dataset.collectionTarget !== undefined) {
            modulesCollection = document.getElementById(event.target.dataset.collectionTarget);
        } else {
            throw new Error('No collection target found for module');
        }

        // const moduleThumbnail = event._originEvent.target;
        // let prototype = moduleThumbnail.dataset.prototype ?? moduleThumbnail.dataset.collectionPrototype;
        // // COLLECTION
        // // version_create_form_data_main_1_modules_0
        // // version_create_form[data][main][1][modules][0]
        // // PROTOTYPE
        // // version_create_form_module_prototypes_collection____MODULE____class
        // // version_create_form[module_prototypes_collection][___MODULE___]
        // // RESULT
        // // version_create_form_data_main_1_modules_0_modules_0_class
        // // version_create_form[data][main][1][modules][0][modules][0][class]
        // prototype = prototype.replace(new RegExp('version_create_form_module_prototypes_collection', 'g'), modulesCollection.id);
        // prototype = prototype.replace(new RegExp('version_create_form\\[module_prototypes_collection\\]', 'g'), modulesCollection.dataset.fullName);
        // event.prototype(prototype);

        // reset variables
        modulesCollection = null;
        modulesCollectionInsertIndex = null;

        moduleSelectionLocked = true;
        closePrototypesModal();
    });

    /**
     * @param {CollectionEvent} event
     */
    document.addEventListener("collection.node.insert.after", function (event) {
        if (!event.collection() || !event.node() || event.collection().dataset.moduleRowClass === undefined) {
            return;
        }

        event.node().classList.remove(...event.node().classList);
        event.node().classList.add(event.collection().dataset.moduleRowClass);

        if (event.collection().dataset.moduleRowClass === 'col') {
            const down = event.node().querySelector(':scope > .cms-module > .cms-module-header > .cms-module-buttons > [data-collection-action=down] .bi-chevron-down');
            down.classList.remove('bi-chevron-down');
            down.classList.add('bi-chevron-right');
            const up = event.node().querySelector(':scope > .cms-module > .cms-module-header > .cms-module-buttons > [data-collection-action=up] .bi-chevron-up');
            up.classList.remove('bi-chevron-up');
            up.classList.add('bi-chevron-left');
        }

        closePrototypesModal();

        moduleFocus(event.node().querySelector('.cms-module'));

        // on insert focus into first contenteditable element
        const contentEditableElement = event.node().querySelector('[contenteditable]');
        if (contentEditableElement) {
            contentEditableElement.focus();
        }
    });

    document.addEventListener("collection.node.delete.after", checkMaxInputVars);
    document.addEventListener("collection.node.insert.after", checkMaxInputVars);
    document.addEventListener("collection.node.add.after", checkMaxInputVars);
    document.addEventListener("collection.node.duplicate.after", checkMaxInputVars);
    document.addEventListener("collection.node.paste.after", checkMaxInputVars);
}

function moduleFocus(module) {
    allLostFocus();
    module.classList.add('active');

    document.getElementById('content-form').classList.remove('d-none');
    // If has form to show
    if (module.closest('div').querySelector('.active >.cms-module-body > .cms-module-edit > .cms-module-form')) {
        document.querySelectorAll('[data-collection=collection]').forEach((element) => element.classList.add('has-form'));
    }
}

function allLostFocus() {
    document.getElementById('content-form').classList.add('d-none');
    document.querySelectorAll('.cms-module').forEach((element) => element.classList.remove('active'));
    document.querySelectorAll('[data-collection=collection]').forEach((element) => element.classList.remove('has-form'));
}

function checkMaxInputVars() {
    let currentInputVars = document.querySelectorAll('input, textarea, select').length;
    const buttons = document.querySelectorAll('#submitBtnGroupDrop1,#defaultSubmitBtn');
    const maxInputVarsMessage = document.getElementById('maxInputVarsMessage');

    if (!maxInputVarsMessage) {
        return;
    }

    const maxInputVars = maxInputVarsMessage.dataset.maxInputVars;

    if (currentInputVars > maxInputVars) {
        [...buttons].forEach((button) => button.classList.add('disabled'));
        maxInputVarsMessage.classList.remove('d-none');
    } else {
        [...buttons].forEach((button) => button.classList.remove('disabled'));
        maxInputVarsMessage.classList.add('d-none');
    }
}

function checkEmptyModules() {
    // check if we have a module form
    const modules = document.querySelectorAll('main [data-collection="collection"] .insert-module');

    if (modules.length === 1) {
        modules[0].classList.add('active');
        modules[0].closest('[data-collection="collection"]').classList.add('active');
    } else {
        modules.forEach((module) => {
            module.classList.remove('active');
            module.closest('[data-collection="collection"]').classList.remove('active');
        });
    }
}
