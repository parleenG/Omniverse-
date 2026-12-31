using UnrealBuildTool;

public class OmniverseChronicles : ModuleRules
{
    public OmniverseChronicles(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

        PublicDependencyModuleNames.AddRange(new[]
        {
            "Core",
            "CoreUObject",
            "Engine",
            "PhysicsCore",
            "InputCore",
            "ProceduralMeshComponent"
        });
    }
}