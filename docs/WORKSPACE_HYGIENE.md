# Workspace Hygiene

This project keeps deployable code under `public`, backend code under `functions`, and operational scripts under `scripts`.

Temporary screenshots and extracted text files often use the `tmp_*` prefix during report and UI testing. These files are useful while debugging, but they should be archived so the project root stays readable.

## Archive temporary artifacts

Dry run first:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\archive_temp_artifacts.ps1
```

Move matching files into a timestamped archive folder:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\archive_temp_artifacts.ps1 -Apply
```

The script only moves root-level files matching `tmp_*`. It does not delete files, and `archives/` is ignored by git.
