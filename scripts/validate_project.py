#!/usr/bin/env python3
"""Static integrity checks for the Unreal source repository.

This does not compile Unreal C++ or validate cooked assets. It catches broken
project metadata and missing source/config files on ordinary GitHub runners.
"""
from pathlib import Path
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
errors = []

def require_file(relative: str) -> None:
    if not (ROOT / relative).is_file():
        errors.append(f"Missing required file: {relative}")

def require_text(relative: str, needle: str) -> None:
    path = ROOT / relative
    if not path.is_file():
        errors.append(f"Cannot inspect missing file: {relative}")
        return
    if needle not in path.read_text(encoding="utf-8"):
        errors.append(f"{relative} does not contain expected entry: {needle}")

project_path = ROOT / "OmniverseChronicles.uproject"
try:
    project = json.loads(project_path.read_text(encoding="utf-8"))
except (OSError, json.JSONDecodeError) as exc:
    errors.append(f"Invalid project descriptor: {exc}")
    project = {}

modules = project.get("Modules", [])
if not any(module.get("Name") == "OmniverseChronicles" for module in modules):
    errors.append("Project descriptor is missing the OmniverseChronicles module.")

required = [
    "Source/OmniverseChronicles.Target.cs",
    "Source/OmniverseChroniclesEditor.Target.cs",
    "Source/OmniverseChronicles/OmniverseChronicles.Build.cs",
    "Source/OmniverseChronicles/OmniverseChronicles.cpp",
    "Source/OmniverseChronicles/Characters/OCPlayerCharacter.cpp",
    "Source/OmniverseChronicles/GameModes/OCGameMode.cpp",
    "Source/OmniverseChronicles/World/OCWorldEnvironment.cpp",
    "Source/OmniverseChronicles/World/OCProceduralWorld.cpp",
    "Source/OmniverseChronicles/World/OCPlanetSurfaceStreamer.cpp",
    "Config/DefaultEngine.ini",
    "Config/DefaultInput.ini",
]
for item in required:
    require_file(item)

require_text("Config/DefaultEngine.ini", "GlobalDefaultGameMode=/Script/OmniverseChronicles.OCGameMode")
require_text("Config/DefaultEngine.ini", "Orientation=Landscape")
require_text("Config/DefaultInput.ini", 'AxisName="MoveForward"')
require_text("Config/DefaultInput.ini", "DefaultTouchInterface=")
require_text("Source/OmniverseChronicles/World/OCWorldEnvironment.cpp", "MoonLight->SetIntensity")
require_text("Source/OmniverseChronicles/World/OCProceduralWorld.cpp", "GenerateFoliage")
require_text("Source/OmniverseChronicles/World/OCPlanetSurfaceStreamer.h", "int32 ChunkRadius = 1;")
require_text("Source/OmniverseChronicles/World/OCPlanetSurfaceStreamer.h", "int32 QuadsPerChunk = 32;")
require_text("Source/OmniverseChronicles/World/OCPlanetSurfaceStreamer.cpp", "PendingChunks.RemoveAt")
require_text("Source/OmniverseChronicles/World/OCPlanetSurfaceStreamer.cpp", "TreesPerMeshPerChunk")

if errors:
    print("Omniverse source integrity: FAILED")
    for error in errors:
        print(f" - {error}")
    sys.exit(1)

print("Omniverse source integrity: PASSED")
print("Project metadata, required source files, and mobile configuration are present.")
print("Note: this check does not replace an Unreal Engine compile or Android device test.")
