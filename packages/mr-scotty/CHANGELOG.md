# Changelog

<!-- You should *NOT* be adding new change log entries to this file.
     You should create a file in the news directory instead.
     For helpful instructions, please see:
     https://6.docs.plone.org/volto/developer-guidelines/contributing.html#create-a-pull-request
-->

<!-- towncrier release notes start -->

## 1.0.1 (2026-12-06)


### Feature

- Beam a whole site from its root: give the site root (`https://example.org/` or `https://example.org/Plone`) as the source. Its home page fields and blocks update the destination site root in place, and everything inside keeps its path. @sneridagh 
- Initial release of Mr. Scotty, a Plone Aurora control panel that beams content between Plone sites through `plone.restapi`. @sneridagh
    - Plan a transfer, check it, beam it in a background job with live progress in Activity, and cancel it.
    - Keep paths, UUIDs, workflow states, publication dates, creators and folder order; create missing parents.
    - Beam whole folders with everything inside.
    - Choose what happens to content that already exists: fail, skip, update, keep both, or replace with a backup.
    - Beam images and files with the content that uses them, and rewrite links to pages beamed in the same run.
    - Flag content types the destination lacks, and beam them as another type or skip them.
    - Convert page bodies to Aurora's document model (Plate) on the way.
    - Read every written item back after a run and report what differs.
    - Connect anonymously, with a bearer token that is renewed during long runs, or with a username and password.
    - Work with servers that serve the REST API without `++api++`, such as Nick.
    - Gate the control panel on the Manager role, with an opt-in SSRF policy for the hosts it may reach. 


### Bugfix

- Keep the UUID in relations to items that are already on the destination, such as images skipped under "Skip existing content". Without it, Nick refused the referencing page with a 500. @sneridagh 
- Leave out relations to items skipped for their type when nothing is at their destination path, instead of writing a relation that the destination refuses; point them at the item that is there otherwise. Links to such items keep pointing at the source. @sneridagh 


### Internal

- Develop and test against Plone Aurora 1.0.0-alpha.34. @sneridagh
