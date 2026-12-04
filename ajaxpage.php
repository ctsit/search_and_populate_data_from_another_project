<?php

namespace UF_CTSI\SAPDAP;
require_once __DIR__ . '/SAPDAP.php';

$EM = new SAPDAP();
$instrument = $_REQUEST['instrument'] ?? null;

if (($_REQUEST['action'] ?? null) === 'instances') {
    // Expand search results: list repeating instances of the matched records.
    $record_ids = $_REQUEST['recordIds'] ?? [];
    echo json_encode((object) $EM->getRepeatingInstances($record_ids, $instrument));
    exit;
}

$record_id = $_REQUEST['recordId'] ?? null;
$source_event_id = $_REQUEST['eventId'] ?? null;
$source_form = $_REQUEST['form'] ?? null;
$source_instance = $_REQUEST['instance'] ?? null;

$result = $EM->getPersonInfo($record_id, $instrument, $source_event_id, $source_form, $source_instance);
echo json_encode($result);
