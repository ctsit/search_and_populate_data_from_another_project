<?php

namespace UF_CTSI\SAPDAP;

use ExternalModules\AbstractExternalModule;
use DataEntry;

class SAPDAP extends AbstractExternalModule
{

    function redcap_every_page_top($project_id)
    {
        if ($project_id && $this->isPage('ExternalModules/manager/project.php')) {
            $this->setJsSettings([
                'modulePrefix' => $this->PREFIX,
                'sourceProjectId' => $this->getProjectSetting('target_pid'),
                'thisProjectId' => $project_id
            ]);
            $this->includeJs('js/config_menu.js');
        }
    }

    function redcap_data_entry_form_top($project_id, $record, $instrument, $event_id, $group_id, $repeat_instance)
    {

        // only spawn search interface on specified form
        if (!in_array($instrument, (array) $this->getProjectSetting('show_on_form'))) return;
        $target_pid = $this->getProjectSetting('target_pid');

        // collect source project's field labels if needed
        $source_fields_mapping = [];
        if ($this->getProjectSetting('limit_fields')) {
            $mapping = $this->fetchMappings($instrument);
            $source_fields = array_keys($mapping);

            /* FIXME: EM query does not like field_name IN
             * mysqli_result object is not behaving with fetch_all
             */
            // $sql = "SELECT field_name, element_label
            //     FROM redcap_metadata
            //     WHERE project_id = ?
            //         AND field_name IN (?)";
            // $source_fields_mapping = $this->framework->
            //                        query($sql,
            //                              [$target_pid,
            //                               implode(",`", $source_fields)
            //                              ]
            //                        )->fetch_all(MYSQLI_ASSOC);

            // HACK: fetch the entire data dictionary just to get the field labels
            // TODO: replace this with direct query for better performance
            $source_fields_mapping =\MetaData::getDataDictionary(/*$returnFormat= */ 'array',
                                                                 /*$returnCsvLabelHeaders= */true,
                                                                 /*$fields= */$source_fields,
                                                                 /*$forms= */array(),
                                                                 /*$isMobileApp= */false,
                                                                 /*$draft_mode= */false,
                                                                 /*$revision_id= */null,
                                                                 /*$project_id_override= */$target_pid
                                                                 /*$delimiter=','*/);

            foreach($source_fields_mapping as $k => $v) {
                $source_fields_mapping[$k] = $v['field_label'];
            }
        }

        // get redcap version
        $version_support = null;
        // set support boolean
        if (
            (\REDCap::versionCompare(REDCAP_VERSION, '14.5.35', '>=') &&
                \REDCap::versionCompare(REDCAP_VERSION, '14.6.0', '<')) ||
            \REDCap::versionCompare(REDCAP_VERSION, '15.0.1', '>')
        ) {
            $version_support = true;
        } else {
            $version_support = false;
        }
        $search_query_label = $this->getProjectSetting('search_query_label_override') ?: $this->tt('search_query_label');
        $search_query_subtext = $this->getProjectSetting('search_query_subtext_override') ?: $this->tt('search_query_subtext');

        // Optional placement of the search box next to a field on this form.
        // positionSearchBox() (JS) leaves the box at the top, with a console
        // warning, if the field isn't on the page.
        $search_position_field = $this->fetchFormSetting($instrument, 'search_position_field') ?: null;
        $search_position = $this->fetchFormSetting($instrument, 'search_position') === 'below' ? 'below' : 'above';

        $this->setJsSettings([
            'target_pid' => $target_pid,
            'ajaxpage' => $this->getUrl('ajaxpage.php'),
            'limit_fields' => $this->getProjectSetting('limit_fields'),
            'source_fields_mapping' => $source_fields_mapping,
            'version_support' => $version_support,
            'focus_search_on_load' => $this->getProjectSetting('focus_search_on_load'),
            'search_query_label' => $search_query_label,
            'search_query_subtext' => $search_query_subtext,
            'search_position_field' => $search_position_field,
            'search_position' => $search_position,
            'checkbox_status_template' => $this->tt('checkbox_status_template'),
            'checkbox_status_checked' => $this->tt('checkbox_status_checked'),
            'checkbox_status_unchecked' => $this->tt('checkbox_status_unchecked'),
        ]);
        $this->includeJs('js/custom_data_search.js');
        // Wrap core's search box so positionSearchBox() can move it as a unit.
        echo '<div id="sapdap-search-container">';
        DataEntry::renderSearchUtility();
        echo '</div>';

        include 'data_confirm_modal.html';
        echo '</br>';
    }

    function getPersonInfo($record_id, $instrument, $source_event_id = null, $source_form = null, $source_instance = null)
    {

        if (!$record_id | !$instrument) return false;
        $target_project_id = $this->getProjectSetting('target_pid');

        $mapping = $this->fetchMappings($instrument);

        $source_fields = array_keys($mapping);

        $get_data = [
            'project_id' => $target_project_id,
            'records' => $record_id,
            //'events' => $event,
            'fields' => $source_fields,
        ];

        $redcap_data = \REDCap::getData($get_data);

        if (!isset($redcap_data[$record_id])) {
            return [];
        }
        $record_data = $redcap_data[$record_id];

        // Non-repeating data is keyed by event id. Use the event the search
        // matched; without one, use the record's first event. A record whose
        // mapped fields all live on a repeating instrument may have no
        // non-repeating slice at all.
        $non_repeating_event_id = $source_event_id;
        if ($non_repeating_event_id === null || !isset($record_data[$non_repeating_event_id])) {
            $non_repeating_event_id = null;
            foreach (array_keys($record_data) as $key) {
                if ($key !== 'repeat_instances') {
                    $non_repeating_event_id = $key;
                    break;
                }
            }
        }
        $non_repeating_data = $non_repeating_event_id !== null ? ($record_data[$non_repeating_event_id] ?? []) : [];

        // The repeating instance the user selected, if any. A match on a
        // non-repeating form also carries a form and instance (always 1), so
        // only treat it as a selected instance if that form actually repeats.
        $source_proj = new \Project($target_project_id);
        $selected_instance_data = [];
        $has_selected_instance = $source_event_id !== null && $source_form !== null && $source_instance !== null
            && $source_proj->isRepeatingForm($source_event_id, $source_form);
        if ($has_selected_instance) {
            $selected_instance_data = $record_data['repeat_instances'][$source_event_id][$source_form][$source_instance] ?? [];
        }

        // Each mapped field is read from exactly one place, chosen by its
        // instrument: fields on the selected repeating instrument come from the
        // selected instance; all other fields come from the non-repeating data.
        // A blank value stays blank -- it is never filled in from another
        // instance or event, which would mix data from different instances.
        $target_person_data = [];
        foreach ($mapping as $source_key => $target_key) {
            $source_field_form = $source_proj->metadata[$source_key]['form_name'] ?? null;
            if ($has_selected_instance && $source_field_form === $source_form) {
                $value = $selected_instance_data[$source_key] ?? '';
            } else {
                $value = $non_repeating_data[$source_key] ?? '';
            }
            $target_person_data[$target_key] = $this->convertDateFormat($target_key, $value);
        }

        return $target_person_data;
    }

    /**
     * For each given source record, list the instances of every repeating
     * instrument that holds at least one mapped source field, so that the
     * search autocomplete can offer one result per instance rather than one
     * per record.
     *
     * Returns [record_id => [['event_id', 'form', 'instance', 'label'], ...]].
     * Records without instances of a mapped repeating instrument are omitted.
     * Repeating *events* (whole event repeats) are not expanded.
     */
    function getRepeatingInstances($record_ids, $instrument)
    {
        $record_ids = array_slice(array_values(array_unique(array_map('strval', (array) $record_ids))), 0, 50);
        if (empty($record_ids) || !$instrument) return [];

        $source_pid = $this->getProjectSetting('target_pid');
        $mapping = $this->fetchMappings($instrument);
        if (!$source_pid || empty($mapping)) return [];

        $Proj = new \Project($source_pid);

        // Repeating forms (per event) that contain at least one mapped field,
        // along with each one's custom repeating-instrument label.
        $mapped_forms = [];
        foreach (array_keys($mapping) as $source_field) {
            $form = $Proj->metadata[$source_field]['form_name'] ?? null;
            if ($form !== null) $mapped_forms[$form] = true;
        }
        $repeating = []; // [event_id][form] => custom label
        foreach ($Proj->getRepeatingFormsEvents() as $event_id => $forms) {
            if (!is_array($forms)) continue; // whole repeating event; not supported
            foreach ($forms as $form => $custom_label) {
                if (isset($mapped_forms[$form])) {
                    $repeating[$event_id][$form] = (string) $custom_label;
                }
            }
        }
        if (empty($repeating)) return [];

        // Fetch the mapped fields plus any fields piped into the custom labels.
        $fields = array_keys($mapping);
        foreach ($repeating as $forms) {
            foreach ($forms as $custom_label) {
                preg_match_all('/\[([a-z][a-z0-9_]*)\]/', $custom_label, $matches);
                foreach ($matches[1] as $label_field) {
                    if (isset($Proj->metadata[$label_field])) $fields[] = $label_field;
                }
            }
        }
        $fields[] = $Proj->table_pk;

        $redcap_data = \REDCap::getData([
            'project_id' => $source_pid,
            'records' => $record_ids,
            'fields' => array_values(array_unique($fields)),
        ]);

        $result = [];
        foreach ($record_ids as $record_id) {
            $repeat_instances = $redcap_data[$record_id]['repeat_instances'] ?? [];
            foreach ($repeating as $event_id => $forms) {
                foreach ($forms as $form => $custom_label) {
                    $instances = $repeat_instances[$event_id][$form] ?? [];
                    ksort($instances, SORT_NUMERIC);
                    foreach ($instances as $instance => $instance_data) {
                        $result[$record_id][] = [
                            'event_id' => (string) $event_id,
                            'form' => (string) $form,
                            'instance' => (string) $instance,
                            'label' => $this->buildInstanceLabel($Proj, $form, $instance, $custom_label, (array) $instance_data),
                        ];
                    }
                }
            }
        }

        return $result;
    }

    /**
     * Fill [field] tokens in a repeating instrument's custom label with the
     * instance's raw values. Piping:: is deliberately avoided since its
     * signature varies across supported REDCap versions. Falls back to
     * "<Form label> #<instance>" when there is no usable custom label.
     */
    private function buildInstanceLabel($Proj, $form, $instance, $custom_label, $instance_data)
    {
        $label = trim(preg_replace_callback(
            '/\[([a-z][a-z0-9_]*)\]/',
            function ($m) use ($instance_data) {
                $value = $instance_data[$m[1]] ?? '';
                return is_scalar($value) ? (string) $value : '';
            },
            $custom_label
        ));
        $form_label = strip_tags($Proj->forms[$form]['menu'] ?? $form);
        return "$form_label #$instance" . ($label !== '' ? ": $label" : '');
    }

    // Copied nearly exactly from the DataQuality class because it's a private function
    // TODO: utilize DateTimeRC::datetimeConvert, but this does all the lifting
    private function convertDateFormat($field, $value)
    {
        global $Proj;
        // Get field validation type, if exists
        $valType = $Proj->metadata[$field]['element_validation_type'] ?? null;
        // If field is a date[time][_seonds] field with MDY or DMY formatted, then reformat the displayed date for consistency
        if (
            $valType !== null && $value != '' && !is_array($value) && substr($valType, 0, 4) == 'date'
            && (substr($valType, -4) == '_mdy' || substr($valType, -4) == '_dmy')
        ) {
            // Get array of all available validation types
            $valTypes = getValTypes();
            $valTypes['date_mdy']['regex_php'] = $valTypes['date_ymd']['regex_php'];
            $valTypes['date_dmy']['regex_php'] = $valTypes['date_ymd']['regex_php'];
            $valTypes['datetime_mdy']['regex_php'] = $valTypes['datetime_ymd']['regex_php'];
            $valTypes['datetime_dmy']['regex_php'] = $valTypes['datetime_ymd']['regex_php'];
            $valTypes['datetime_seconds_mdy']['regex_php'] = $valTypes['datetime_seconds_ymd']['regex_php'];
            $valTypes['datetime_seconds_dmy']['regex_php'] = $valTypes['datetime_seconds_ymd']['regex_php'];
            // Set regex pattern to use for this field
            $regex_pattern = $valTypes[$valType]['regex_php'];
            // Run the value through the regex pattern
            preg_match($regex_pattern, $value, $regex_matches);
            // Was it validated? (If so, will have a value in 0 key in array returned.)
            $failed_regex = (!isset($regex_matches[0]));
            if ($failed_regex) return $value;
            // Dates
            if ($valType == 'date_mdy') {
                $value = \DateTimeRC::date_ymd2mdy($value);
            } elseif ($valType == 'date_dmy') {
                $value = \DateTimeRC::date_ymd2dmy($value);
            } else {
                // Datetime and Datetime seconds
                list($this_date, $this_time) = explode(" ", $value);
                if ($valType == 'datetime_mdy' || $valType == 'datetime_seconds_mdy') {
                    $value = trim(\DateTimeRC::date_ymd2mdy($this_date) . " " . $this_time);
                } elseif ($valType == 'datetime_dmy' || $valType == 'datetime_seconds_dmy') {
                    $value = trim(\DateTimeRC::date_ymd2dmy($this_date) . " " . $this_time);
                }
            }
        }
        // Return the value
        return $value;
    }

    protected function includeJs($file)
    {
        echo '<script src="' . $this->getUrl($file) . '"></script>';
    }

    protected function setJsSettings($settings)
    {
        echo '<script>SAPDAP = ' . json_encode($settings) . ';</script>';
    }

    function fetchMappings($instrument)
    {
        $mapping_json = $this->fetchFormSetting($instrument, 'mapping');
        if ($mapping_json === null) {
            return [];
        }
        return json_decode($mapping_json, true) ?? [];
    }

    /**
     * Return one sub-setting of the "Enabled Forms" entry for $instrument.
     * The sub-settings are stored as index-aligned arrays, so find the
     * instrument's position in show_on_form and read $key at that index.
     */
    function fetchFormSetting($instrument, $key)
    {
        $target_forms = (array) $this->getProjectSetting('show_on_form');
        $instrument_index = array_search($instrument, $target_forms);
        if ($instrument_index === false) {
            return null;
        }
        return $this->getProjectSetting($key)[$instrument_index] ?? null;
    }
}
