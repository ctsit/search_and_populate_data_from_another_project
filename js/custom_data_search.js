$(document).ready(function () {
    if (SAPDAP.limit_fields) {
        // field selector options are initially for the target, not source project
        // replace them with only those defined in the project config
        $("#field_select").empty();
        $.each(SAPDAP.source_fields_mapping, function (key, label) {
            $("#field_select").append($("<option></option>").val(key).html(label));
        });
    } else {
        $("#field_select").parent().parent().hide()
    }

    if (SAPDAP.focus_search_on_load) {
        // REDCap core focuses the first visible form field via its own
        // setTimeout(fn, 10) in DataEntry.js on every data entry page load;
        // wait it out so that focus isn't immediately stolen back.
        setTimeout(function () {
            $('#search_query').trigger('focus');
        }, 100);
    }

    // Replace REDCap core's default "Search query" label/subtext with this
    // module's own (translatable, project-overridable) wording.
    // RCView::tt() wraps its output in <span data-rc-lang="..."> by default,
    // so the label is an element (the first child span), not a bare text node.
    var $searchLabelCell = $('#search_query').closest('tr').find('td.labelrc');
    var $searchLabelSpan = $searchLabelCell.children('span').first();
    var $searchSubtextDiv = $searchLabelCell.children('div').first();
    if ($searchLabelSpan.length) {
        $searchLabelSpan.text(SAPDAP.search_query_label);
    }
    if ($searchSubtextDiv.length) {
        $searchSubtextDiv.text(SAPDAP.search_query_subtext);
    }

    // Move the search box next to a configured field, if any (#21).
    positionSearchBox();

    // setting up the dialog for the search confirmation before copying
    $("#dialog-data-stp").dialog({
        autoOpen: false,
        draggable: true,
        resizable: true,
        closeOnEscape: true,
        minWidth: 500,
        modal: true,
        open: function () {
            // clicking the background of the modal closes the modal
            $('.ui-widget-overlay').bind('click', function () {
                $('#dialog-data-stp').dialog('close');
            })
        }
    });

    // based on the redcap version call different enableDataSearchAutocomplete functions
    if (SAPDAP.version_support) {
        // copy relevant function and override it
        function enableDataSearchAutocomplete(field, arm) {
            search = null;
            search = $('#search_query').autocomplete({
                source: sapdapSource(field, arm),
                minLength: 1,
                delay: 50,
                select: function (event, ui) {
                    // Reset value in textbox
                    $('#search_query').val('');
                    // Get record and event_id values and redirect to form
                    // REDCap encodes a search result's routing data as JSON (17.4.0+)
                    // or as legacy pipe-delimited fields; see parsePayload().
                    var payload = parsePayload(ui.item.value);
                    var record_id = payload.record;
                    if (!payload.form) {
                        let record_url = app_path_webroot + 'DataEntry/record_home.php?pid=' + SAPDAP.target_pid + '&id=' + record_id + '&arm=' + payload.arm;
                        ajaxGet(record_id);
                    } else {
                        let record_url = app_path_webroot + 'DataEntry/index.php?pid=' + SAPDAP.target_pid + '&page=' + payload.form + '&event_id=' + payload.event_id + '&id=' + record_id + '&instance=' + payload.instance;
                        ajaxGet(record_id, payload.event_id, payload.form, payload.instance);
                    }
                    event.stopImmediatePropagation();
                    //end of override
                    return false;
                },
                focus: function (event, ui) {
                    // Reset value in textbox
                    $('#search_query').val('');
                    return false;
                },
                response: function (event, ui) {
                    // When it opens, hide the progress icon/text
                    $('#search_progress').fadeOut('fast');
                }
            })
                .data('ui-autocomplete')._renderItem = function (ul, item) {
                    return $("<li></li>")
                        .data("item", item)
                        .append("<a>" + item.label + "</a>")
                        .appendTo(ul);
                };
        }
        $(function () {
            // Enable searching via auto complete
            enableDataSearchAutocomplete($('#field_select').val(), '<?=getArm()?>');
            // If user selects new field for Data Search, set search query input to blank
            $('#field_select').change(function () {
                // Reset query text
                $('#search_query').val('');
                // Enable searching via auto complete
                enableDataSearchAutocomplete($(this).val(), '<?=getArm()?>');
            });
            // Make progress gif appear when loading new results
            $('#search_query').keydown(function (e) {
                if ([13, 38, 40].indexOf(e.which) > -1) return; // Ignore left, right, up and down arrow keys
                $('ul.ui-autocomplete:last').hide();
                $('ul.ui-autocomplete:last li').each(function () {
                    $(this).remove();
                });
                if (e.which == 27) {
                    e.target.value = '';
                    showSearchProgress(0);
                }
                else {
                    showSearchProgress(1);
                }
            });
        });
        // end of imported function
    } else {
        // copy relevant function and override it
        function enableDataSearchAutocomplete(field, arm) {
            search = null;
            search = $('#search_query').autocomplete({
                source: sapdapSource(field, arm),
                minLength: 1,
                delay: 50,
                select: function (event, ui) {
                    // Reset value in textbox
                    $('#search_query').val('');
                    // Get record and event_id values and redirect to form
                    // REDCap encodes a search result's routing data as JSON (17.4.0+)
                    // or as legacy pipe-delimited fields; see parsePayload().
                    var payload = parsePayload(ui.item.value);
                    var record_id = payload.record;
                    /****
                     * The following 2 lines constitute the override,
                     * use custom project as target and open in new tab
                     */
                    let record_url = app_path_webroot + 'DataEntry/index.php?pid=' + SAPDAP.target_pid + '&page=' + payload.form + '&event_id=' + payload.event_id + '&id=' + record_id + '&instance=' + payload.instance;
                    ajaxGet(record_id, payload.event_id, payload.form, payload.instance);
                    //window.open(record_url);
                    event.preventDefault(); // stop the browser default behavior
                    event.stopImmediatePropagation(); // stop other handlers from running on that same event
                    // end of override
                    return false;

                },
                focus: function (event, ui) {
                    // Reset value in textbox
                    $('#search_query').val('');
                    return false;
                },
                response: function (event, ui) {
                    // When it opens, hide the progress icon/text
                    $('#search_progress').fadeOut('fast');
                }
            })
                .data('ui-autocomplete')._renderItem = function (ul, item) {
                    return $("<li></li>")
                        .data("item", item)
                        .append("<a>" + item.label + "</a>")
                        .appendTo(ul);
                };
        }
        $(function () {
            // Enable searching via auto complete
            enableDataSearchAutocomplete($('#field_select option:first').val(), '1');
            // If user selects new field for Data Search, set search query input to blank
            $('#field_select').change(function () {
                // Reset query text
                $('#search_query').val('');
                // Enable searching via auto complete
                enableDataSearchAutocomplete($(this).val(), '1');
            });
            // Make progress gif appear when loading new results
            $('#search_query').keydown(function (e) {
                if (e.which == 40) return; // If down arrow is clicked, then stop
                $('ul.ui-autocomplete:last').hide();
                $('ul.ui-autocomplete:last li').each(function () {
                    $(this).remove();
                });
                showSearchProgress(1);
            });
        });
        // end of imported function
    }
});

/**
 * Decode a search result's routing data. REDCap encodes it as a JSON object
 * (17.4.0+) or as legacy pipe-delimited fields where the record id is always
 * last, whether or not the "arm" field is present (14.x has no arm; 15.1.0-17.3.x
 * add it). Mirrors REDCap core's own enableDataSearchAutocomplete().
 */
function parsePayload(value) {
    try {
        const payload = JSON.parse(value);
        if (payload && typeof payload === 'object') return payload;
    } catch (e) { /* fall through to pipe parsing */ }
    const data_arr = String(value).split('|');
    return {
        instance: data_arr[0],
        form: data_arr[1],
        event_id: data_arr[2],
        arm: data_arr.length > 4 ? data_arr[3] : undefined,
        record: data_arr[data_arr.length - 1]
    };
}

/**
 * Move the Data Search box from the top of the page to just above or below a
 * configured field's row on the form. If the field isn't on the page, the box
 * stays at the top. The box is not tied to the field's branching logic.
 */
function positionSearchBox() {
    const field = SAPDAP.search_position_field;
    if (!field) return;

    const $container = $('#sapdap-search-container');
    const $fieldRow = $('#questiontable tr').filter(function () {
        return $(this).attr('sq_id') === field;
    }).first();
    if (!$container.length || !$fieldRow.length) {
        console.warn('Search and Populate Data From Another Project: field "' + field +
            '" was not found on this form, so the search box stays at the top.');
        return;
    }

    const $searchRow = $('<tr class="sapdap-search-row"><td colspan="3"></td></tr>');
    $searchRow.children('td').append($container);
    if (SAPDAP.search_position === 'below') {
        $fieldRow.after($searchRow);
    } else {
        $fieldRow.before($searchRow);
    }

    // Core's search box has a 40px top margin meant for the top of the page.
    $container.children().first().css('margin', '10px 0');

    // The box is now inside REDCap's <form id="form">. Point its inputs at a
    // nonexistent form so they aren't posted (or submitted) with the record.
    $container.find(':input').attr('form', 'sapdap-search-detached');
}

/**
 * Turn HTML-escaped text from ajaxpage.php back into plain text. A detached
 * <textarea> parses its content as text only, so no markup or script runs.
 */
function decodeHtml(text) {
    return $('<textarea>').html(text).text();
}

/**
 * Autocomplete source: run REDCap core's search against the source project,
 * then expand each matched record into one result per instance of the
 * repeating instrument(s) holding mapped fields, so the user can pick which
 * instance to copy from. Falls back to the plain core results on any error.
 */
function sapdapSource(field, arm) {
    const search_url = app_path_webroot + 'DataEntry/search.php?field=' + field + '&pid=' + SAPDAP.target_pid + '&arm=' + arm;
    const max_results = 50;

    return function (request, response) {
        $.getJSON(search_url, { term: request.term })
            .done(function (core_results) {
                if (!Array.isArray(core_results) || core_results.length === 0) {
                    response(core_results || []);
                    return;
                }
                const record_ids = [...new Set(core_results.map(r => parsePayload(r.value).record))];
                $.getJSON(SAPDAP.ajaxpage, {
                    action: 'instances',
                    instrument: new URLSearchParams(window.location.search).get('page'),
                    recordIds: record_ids
                })
                    .done(function (instances_by_record) {
                        response(expandSearchResults(core_results, instances_by_record || {}).slice(0, max_results));
                    })
                    .fail(function () {
                        response(core_results);
                    });
            })
            .fail(function () {
                response([]);
            });
    };
}

function expandSearchResults(core_results, instances_by_record) {
    const rows = [];
    const seen = new Set();
    const addRow = function (label, payload) {
        const key = [payload.record, payload.event_id, payload.form, payload.instance].join('|');
        if (seen.has(key)) return;
        seen.add(key);
        rows.push({ label: label, value: JSON.stringify(payload) });
    };

    core_results.forEach(function (result) {
        const payload = parsePayload(result.value);
        const instances = instances_by_record[payload.record] || [];

        if (instances.length === 0) {
            // no instances to choose from; keep the core result as-is
            if (!seen.has(result.value)) {
                seen.add(result.value);
                rows.push(result);
            }
            return;
        }

        // The match itself is on one of the expandable instances: offer just that one.
        const direct = instances.find(i =>
            i.form == payload.form && i.event_id == payload.event_id && i.instance == payload.instance);
        const choices = direct ? [direct] : instances;

        choices.forEach(function (inst) {
            addRow(
                result.label + ' &mdash; <span class="sapdap-instance">' + inst.label + '</span>', // already HTML-escaped by ajaxpage.php
                {
                    instance: inst.instance,
                    form: inst.form,
                    event_id: inst.event_id,
                    arm: payload.arm,
                    record: payload.record
                }
            );
        });
    });
    return rows;
}

function ajaxGet(record_id, source_event_id, source_form, source_instance) {
    const urlParams = new URLSearchParams(window.location.search);
    const data = {
        recordId: record_id,
        instrument: urlParams.get('page')
    };
    // Only include these when known -- jQuery would otherwise serialize a
    // JS `undefined` as the literal string "undefined".
    if (source_event_id != null) data.eventId = source_event_id;
    if (source_form != null) data.form = source_form;
    if (source_instance != null) data.instance = source_instance;
    $.get({
        url: SAPDAP.ajaxpage,
        data: data,
    })
        .done(function (data) {
            response_data = JSON.parse(data);
            showDataConfirmModal(response_data);
        });
}

function pasteValues(values) {
    for (let [key, value] of Object.entries(values)) {
        // A blank source value must blank the target, so normalize null/undefined
        // to '' (otherwise it would be written as the literal text "null").
        if (value === null || value === undefined) value = '';
        // Values arrive HTML-escaped (for safe display in the confirmation
        // dialog); paste the plain text.
        if (typeof value === 'string') value = decodeHtml(value);
        // text inputs, plus Notes fields, which REDCap renders as <textarea> (#49)
        let $target_field = $(`input[name='${key}'], textarea[name='${key}']`);
        if ($target_field.length == 0) {
            // not found by name attr, field may be present as a dropdown
            selectFromDropdown(key, value);
        }
        // radio and regular text boxes
        if ($target_field.attr('class') == 'hiddenradio') {
            if (value === '') {
                // Clear any existing selection using REDCap core's own reset,
                // which also updates enhanced choices, piping, branching and
                // calcs. Core ignores repeat calls within 50 ms via this
                // global flag, so reset it to clear several radios in one paste.
                justClickedEnhancedChoice = false;
                radioResetVal(key, 'form');
                continue;
            }
            // collect all radio fields in all layouts
            let $inputs = $target_field.siblings('[class*="choice"]');
            // select radio assuming target coded value matches source coded value
            $inputs.find(`[value='${value}']`).click();
        } else {
            // FIXME: does not honor desired date formatting
            $target_field.val(`${value}`);
            $target_field.blur();
        }

        if (typeof value === 'object' && value !== null) {
            handleCheckboxGroup(key, value);
        }

    }
}

function handleCheckboxGroup(fieldName, valuesObj) {
    // Build a selector based on checkbox naming convention.
    const selector = `input[name="__chkn__${fieldName}"]`;
    const $checkboxes = $(selector);

    if ($checkboxes.length === 0) {
        return;
    }

    Object.entries(valuesObj).forEach(([pos, ticked]) => {
        // Convert position to a zero-based index.
        const index = parseInt(pos, 10) - 1;
        const $checkbox = $checkboxes.eq(index);

        if ($checkbox.length) {
            const shouldBeChecked = ticked == "1" || ticked == 1;
            if ($checkbox.prop('checked') !== shouldBeChecked) {
                $checkbox.click();
            }
        }
    });
}

function selectFromDropdown(key, value) {
    const $target_row = $(`tr[sq_id='${key}']`);
    const $ac_target_field = $($target_row.find("input")[0]); // ac = auto complete
    const $select_field = $(`select[name='${key}']`);

    // A blank source value clears the target dropdown (and its autocomplete
    // text box, if the field uses one).
    if (value === '') {
        $select_field.val('');
        if ($ac_target_field.hasClass('rc-autocomplete')) {
            $ac_target_field.val('');
        }
        return;
    }

    // used to handle cases where the value provided is the displayed value of the desired option,
    // rather than the coded value (value attribute)
    const displayed_option_value = $select_field
        .children()
        .filter((i, e) => {
            return ($(e).html() == value);
        })
        .val();

    // autocomplete fields
    if ($ac_target_field.attr('class') == 'x-form-text x-form-field rc-autocomplete ui-autocomplete-input') {
        // the non-coded value must be put in the text box to allow the user to see the pipe occured
        // if displayed_value is undefined, this function sets the value to nothing
        const displayed_value = $select_field
            .children(`[value='${value}']`)
            .html();
        $ac_target_field.val(displayed_value);

        if ($ac_target_field.val() != value && displayed_option_value != undefined) {
            // TODO: handle the possibilty that this value could go in an "other" field behind branching logic
            $ac_target_field.val(value);
        }
        return;
    }

    // non autocomplete fields
    $select_field.val(value);
    if ($select_field.val() != value && displayed_option_value != undefined) {
        // TODO: handle the possibilty that this value could go in an "other" field behind branching logic
        $select_field.val(displayed_option_value);
    }
}

function showDataConfirmModal(copyData) {
    $("#dialog-data-stp").dialog("open");
    $("#dialog-data-stp").data('copyData', copyData);

    // clear the rows from any previous search
    $('#body-for-stp-modal').empty();

    // Iterate over each key/value in the data object
    Object.entries(copyData).forEach(([key, value]) => {
        let displayValue = '';
        if (typeof value === 'object' && value !== null) {
            displayValue = Object.entries(value)
                .map(([pos, state]) => {
                    const status = state == "1" ? SAPDAP.checkbox_status_checked : SAPDAP.checkbox_status_unchecked;
                    return SAPDAP.checkbox_status_template.replace('{0}', pos).replace('{1}', status);
                })
                .join(', ');
        } else {
            // a blank source value is shown as an empty cell, not "null"
            displayValue = value ?? '';
        }
        // Append a row to the modal table with the field name and its display value.
        $('#body-for-stp-modal').append(
            `<tr><td>${key}</td><td>${displayValue}</td></tr>`
        );
    });
}

function hideDataConfirmModal(isCopy) {
    // close the modal
    $("#dialog-data-stp").dialog("close");
    // get the data from the html
    copydata = $("#dialog-data-stp").data('copyData');
    if (isCopy > 0) {
        // copy the data into the form
        pasteValues(copydata);
    }
    // clean up afterwards
    $("#dialog-data-stp").removeData('copyData');
}
