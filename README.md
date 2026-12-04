# Search and Populate Data From Another Project

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.4251176.svg)](https://doi.org/10.5281/zenodo.4251176)

A REDCap module that searches another project for data to populate fields in the current form. This module embeds REDCap's Search Query functionality into a data entry page, enabling searches of _another_ project to populate fields on the current data entry page.

## Limitations
This module does not support source projects that have multiple arms. All queries of the source project will be against arm 1 of the source project.

## Prerequisites
- REDCap Standard 14.6.4+
- REDCap LTS 15.0.9+

## Easy Installation
- Obtain this module from the Consortium [REDCap Repo](https://redcap.vumc.org/consortium/modules/index.php) via the **Control Center**.

## Manual Installation
- Clone this repo into `<redcap-root>/modules/search_and_populate_data_from_another_project_v0.0.0`.
- Go to **Control Center > External Modules** and enable _Search and Populate Data From Another Project_.
- For each project in which you want to use this module, go to the project home page, click the **Manage External Modules** link, and then enable _Search and Populate Data From Another Project_ for that project.

## Configuration
Access the **Manage External Modules** section of your project, click on _Search and Populate Data From Another Project_'s configure button, and save settings in order to specify the forms where the query box should be visible and provide the field mapping for each of those forms.

- **Project you wish to search**: The source project you will be searching and pulling values from.
    - **Note**: You may only select source projects to which you have access, but user permissions are _not_ checked while the module is used; by defining a source project you are granting access to the data contained in its mapped fields for everyone with access to the target project, _even for users without access to the source project_.
- **Limit fields to search**: Require selection of a single field to search from the source project.
    - Improves performance with large source projects.
- **Place cursor in the search query field when the page loads**: Automatically focuses the search box so users can start typing immediately.
- **Custom search query label** / **Custom search query helper text**: Override the module's default wording for the search box's label and its gray helper text. Leave blank to use the default (see [Internationalization](#internationalization) below).
- **Enabled forms**
    - **Show in this form**: The instrument the following mapping will be applied to.
    - **JSON mapping source:target**: JSON which maps `source_field_names` from the source project to `target_field_names` in your current project.
    - **Place the search box next to this field**: Optionally, a field on this form next to which the Data Search box should appear, instead of at the top of the form. The field must be on the form chosen in **Show in this form**; otherwise the box stays at the top. The box stays visible even if the chosen field is hidden by branching logic or `@HIDDEN`.
    - **Position relative to that field**: Whether the box appears **above** or **below** the chosen field. Defaults to above.

## Repeating instruments in the source project
Mapped source fields may live on repeating instruments in the source project. When the mapping for a form includes fields from a repeating instrument, the search results list **one entry per instance** of that instrument, so you choose exactly which instance to copy from:

- If your search matches a value stored *on* one of those instances (e.g. a sighting's location), only that instance is listed.
- If your search matches a value elsewhere in the record (e.g. a name on a non-repeating form), every instance of the record's repeating instrument is listed, one per line.
- A record with no instances of the repeating instrument is listed once, as usual.

Each instance is labeled with the instrument name, the instance number, and the source project's **custom repeating instrument label** (set in the source project under **Project Setup > Repeating instruments and events**). Set a custom label that pipes in the fields that tell the instances apart, such as `[sighting_date] [sighting_location]`; without one, the entries show only the instrument name and instance number. Only simple `[field_name]` references are filled in; smart variables and other piping features are not.

Once you pick an entry, each mapped value is read from exactly one place:

- **Fields on the selected repeating instrument** come from the instance you picked.
- **All other fields** come from the record's non-repeating data.

A field that is blank there is copied as blank, and it clears the target field. Values are never borrowed from another instance or event, so a copy never mixes data from different instances. Fields on a repeating instrument other than the one you picked, or on any repeating instrument when the record has no instances to pick, are copied as blank.

Only repeating *instruments* are listed this way; instances of entire repeating *events* are not.

## Internationalization
This module ships an `English.ini` master language file (`lang/English.ini`) covering all of its own user-facing text — the search box's label/helper text and everything in the confirmation dialog. To add a translation, follow REDCap's [External Module i18n guide](https://github.com/vanderbilt-redcap/external-module-framework-docs/blob/main/i18n-guide.md): drop a `TranslatedLanguage.ini` file into `lang/` containing translations for some or all of the keys in `English.ini`; any key it doesn't include falls back to the English default. The translated file then becomes selectable as a system/project language setting for this module.

If you translate this module into another language, please share it so it can be included for other users:
- Preferred: open a pull request or an [issue](https://github.com/ctsit/search_and_populate_data_from_another_project/issues) on this repository with your `.ini` file attached.
- Not a developer? No problem &mdash; just email your translated `.ini` file (or even a plain list of the English phrases with your translations) to the module authors at [CTSIT-REDCAP-MODULE-SUPPO@LISTS.UFL.EDU](mailto:CTSIT-REDCAP-MODULE-SUPPO@LISTS.UFL.EDU) and we'll add it for you.

## Troubleshooting
This module fails quietly if there is a configuration or data error. A bad field mapping or a renamed form usually won't throw an error, but each failure produces a distinct, recognizable pattern in the search box or the confirmation dialog. If you notice one of the following, here's the likely cause.

- **The search box does not appear at the top of the intended form.**
  The instrument isn't listed as an **Enabled Forms > Show in this form** entry for this module (or the module isn't enabled for this project at all). This most often happens after a form is renamed: the module's configuration still has the form's *old* unique name saved, which no longer matches the form's current unique name. Reopen **Manage External Modules > configure** and re-select the form.

- **All the target fields are listed in the confirmation dialog, but one shows no data.**
  The mapping entry itself is fine — the module found the source field and knows where to put it — but the matched source record genuinely has no value in that field: either in the repeating instance you selected (for fields on a repeating instrument) or in the record's non-repeating data (see [Repeating instruments in the source project](#repeating-instruments-in-the-source-project)). Check the record in the source project directly to confirm.

- **All the target fields are listed and show data in the confirmation dialog, but one of them is still blank after pressing Copy.**
  The value made it back from the source project, but pasting it into the target field failed. Likely causes: the *target* field name in the mapping has a typo or refers to a field that was renamed or removed from the form; the field is a type the paste logic can't fill this way; or, for a radio/dropdown field, the source and target projects use different coded values for what looks like the same option.

- **One of the target fields is missing from the confirmation dialog entirely.**
  The *source* field name in the mapping has a typo or refers to a field that was renamed or removed in the source project. The module never receives a value for a source field it can't find, so no row is generated for it at all.

## Testing with the example projects
The `examples` directory contains a pair of small REDCap projects you can import to try out the module without needing real data:

- `examples/Test_1_source_project_Animals.xml` &mdash; **Animals**, the _source_ project. Each record is a species with `species` and `common_name` text fields and `has_fur` and `has_operculum` yes/no fields. The Eastern indigo snake record deliberately leaves `has_fur` and `has_operculum` blank. It also has a repeating **Sightings** instrument (`sighting_location`, `sighting_behavior`, `sighting_date`); the Horse conch, Florida scrub jay, Gopher Tortoise, and Cat records each have two or three sightings. The Horse conch's first sighting deliberately has no date.
- `examples/Test_1_target_project_Pets.xml` &mdash; **Pets**, the _target_ project. Each record is a pet with `name` and `birthday` fields, plus `species`, `common_name`, and `has_fur` (yes/no) fields to be populated from Animals. A second, non-repeating **Last Sighting** instrument has `sighting_location`, `sighting_behavior` (a Notes field), and `sighting_date` fields to be populated from one of the Animals sightings, plus a `sighting_common_name` field to be populated from the animal's `common_name`.
- `examples/field_mapping_for_test_1_pets.json` &mdash; the field mapping to paste into the module's configuration, mapping the source project's `species`, `common_name`, and `has_fur` fields to the target project's fields of the same names.
- `examples/field_mapping_for_test_1_last_sighting.json` &mdash; the field mapping for the **Last Sighting** form, mapping the source project's repeating `sighting_location`, `sighting_behavior`, and `sighting_date` fields to the target fields of the same names, and the non-repeating `common_name` field to `sighting_common_name`.

To try it out:

1. In REDCap, go to **My Projects > New Project** and use **Upload a REDCap project XML file** to create a project from `examples/Test_1_source_project_Animals.xml`. Repeat for `examples/Test_1_target_project_Pets.xml`. This gives you an **Animals** project and a **Pets** project, each preloaded with sample records.
2. Enable _Search and Populate Data From Another Project_ for the **Pets** project (see [Manual Installation](#manual-installation)/[Easy Installation](#easy-installation) above if the module isn't installed yet).
3. Open **Pets > Manage External Modules** and click the module's configure button. Set:
    - **Project you wish to search**: Animals
    - **Enabled Forms > Show in this form**: `pets`
    - **Enabled Forms > JSON mapping source:target**: the contents of `examples/field_mapping_for_test_1_pets.json`

   Your configuration should look like this:

   ![Module configuration mapping the Animals source project to the Pets target project's pets form](examples/test_1_module_configuration.png)
4. Save, then open a record's **Pets** form in the Pets project. A search box will appear at the top of the form.
5. Type part of a species or common name from the Animals project (e.g. `Gopher Tortoise`) into the search box and select the matching result.
6. Confirm the copy in the dialog that appears &mdash; the record's `species`, `common_name`, and `has_fur` fields should be populated from the matched Animals record.
7. To check that a blank source value clears a radio button, select **Yes** for `has_fur` on a Pets record, then search for `Eastern indigo snake` and copy it. Its `has_fur` is blank, so the selection should be cleared.

Here's what steps 4–6 look like in practice:

![Typing a query into the Data Search box on the Pets form and selecting the matching Animals record from the autocomplete list](examples/search.png)

![The Confirm Data Copy dialog listing the species and common_name values that will be copied in](examples/confirm.png)

![The Pets record after confirming the copy, with species and common_name populated from the matched Animals record](examples/copied_data.png)

### Testing with a repeating instrument
The **Sightings** instrument in Animals is repeating (with the custom label `[sighting_date] [sighting_location]`), so you can use it to check that the search lists each sighting separately and copies from the one you pick.

1. In **Pets > Manage External Modules**, open the module's configuration and add a second **Enabled Forms** entry:
    - **Show in this form**: `last_sighting`
    - **JSON mapping source:target**: the contents of `examples/field_mapping_for_test_1_last_sighting.json`
2. Save, then open a record's **Last Sighting** form in the Pets project.
3. Type `Horse conch` into the search box. The results should list three entries for the Horse conch record, one per sighting: `Sightings #1: Cedar Key` (this sighting has no date), `Sightings #2: 2026-05-02 Atsena Otie Key`, and `Sightings #3: 2026-07-19 Seahorse Key`.
4. Select the second one. The confirmation dialog should show `sighting_common_name` = `Horse conch`, `sighting_location` = `Atsena Otie Key`, `sighting_behavior` = `Eating a scallop`, and `sighting_date` = `05-02-2026`. The date is converted from the source field's Y-M-D format to the target field's M-D-Y format.
5. Confirm the copy. All four fields on the Last Sighting form should be populated, including the `sighting_behavior` Notes field.
6. Now type `Cedar Key`. Because that value is stored on a sighting, only that one sighting (`Sightings #1`) is listed. Selecting it should copy `Horse conch`, `Cedar Key`, and `Crawling through eel grass`, with a blank `sighting_date`. Because the date is blank on that sighting, the target's date is cleared rather than filled in from another sighting.
7. Type `Green anole`. That record has no sightings, so it's listed once. The confirmation dialog shows `Green anole` for `sighting_common_name` and empty values for the three sighting fields; copying clears those fields on the target.
