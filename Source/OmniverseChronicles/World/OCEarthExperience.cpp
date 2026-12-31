#include "World/OCEarthExperience.h"

#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "World/OCExplorationSaveSubsystem.h"

namespace
{
    int32 MakeRegionSeed(FIntPoint Coordinate, int32 WorldSeed)
    {
        const uint32 Hash = HashCombine(GetTypeHash(Coordinate.X), GetTypeHash(Coordinate.Y));
        return static_cast<int32>(Hash ^ static_cast<uint32>(WorldSeed));
    }
}

void UOCEarthExperience::SetEarthSeed(int32 NewSeed)
{
    if (EarthSeed == NewSeed) return;
    EarthSeed = NewSeed;
    GeneratedRegions.Reset();
    DiscoveryIndex.Reset();
}

EOCEarthBiome UOCEarthExperience::RollBiome(FRandomStream& Random)
{
    const int32 Roll = Random.RandRange(0, 99);
    if (Roll < 20) return EOCEarthBiome::Temperate;
    if (Roll < 36) return EOCEarthBiome::Tropical;
    if (Roll < 49) return EOCEarthBiome::Ocean;
    if (Roll < 60) return EOCEarthBiome::Desert;
    if (Roll < 70) return EOCEarthBiome::Alpine;
    if (Roll < 79) return EOCEarthBiome::Wetland;
    if (Roll < 87) return EOCEarthBiome::Tundra;
    if (Roll < 93) return EOCEarthBiome::Urban;
    return EOCEarthBiome::Volcanic;
}

EOCEarthDiscoveryType UOCEarthExperience::RollDiscovery(EOCEarthBiome Biome, FRandomStream& Random)
{
    TArray<EOCEarthDiscoveryType> Options;
    switch (Biome)
    {
    case EOCEarthBiome::Ocean:
        Options = { EOCEarthDiscoveryType::DeepOceanTrench, EOCEarthDiscoveryType::CrashSite,
            EOCEarthDiscoveryType::ResearchOutpost, EOCEarthDiscoveryType::AlienArtifact };
        break;
    case EOCEarthBiome::Desert:
        Options = { EOCEarthDiscoveryType::AncientRuins, EOCEarthDiscoveryType::HiddenCave,
            EOCEarthDiscoveryType::CrashSite, EOCEarthDiscoveryType::UndergroundNetwork };
        break;
    case EOCEarthBiome::Tropical:
    case EOCEarthBiome::Wetland:
        Options = { EOCEarthDiscoveryType::WildlifeSanctuary, EOCEarthDiscoveryType::HiddenCave,
            EOCEarthDiscoveryType::AncientRuins, EOCEarthDiscoveryType::ResearchOutpost };
        break;
    case EOCEarthBiome::Alpine:
    case EOCEarthBiome::Tundra:
        Options = { EOCEarthDiscoveryType::AuroraField, EOCEarthDiscoveryType::CrashSite,
            EOCEarthDiscoveryType::HiddenCave, EOCEarthDiscoveryType::ResearchOutpost };
        break;
    case EOCEarthBiome::Volcanic:
        Options = { EOCEarthDiscoveryType::VolcanicCaldera, EOCEarthDiscoveryType::AncientRuins,
            EOCEarthDiscoveryType::AlienArtifact };
        break;
    case EOCEarthBiome::Urban:
        Options = { EOCEarthDiscoveryType::LostCity, EOCEarthDiscoveryType::UndergroundNetwork,
            EOCEarthDiscoveryType::ResearchOutpost, EOCEarthDiscoveryType::OrbitalElevator };
        break;
    default:
        Options = { EOCEarthDiscoveryType::AncientRuins, EOCEarthDiscoveryType::WildlifeSanctuary,
            EOCEarthDiscoveryType::CrashSite, EOCEarthDiscoveryType::ResearchOutpost,
            EOCEarthDiscoveryType::HiddenCave };
        break;
    }
    return Options[Random.RandRange(0, Options.Num() - 1)];
}

FText UOCEarthExperience::MakeDiscoveryName(EOCEarthDiscoveryType Type, int32 NameSeed)
{
    static const TCHAR* Prefixes[] = {
        TEXT("Forgotten"), TEXT("Silent"), TEXT("Emerald"), TEXT("Hollow"),
        TEXT("Eternal"), TEXT("Shattered"), TEXT("Veiled"), TEXT("Firstlight")
    };
    const int32 Prefix = FMath::Abs(NameSeed) % UE_ARRAY_COUNT(Prefixes);
    const TCHAR* Suffix = TEXT("Discovery");
    switch (Type)
    {
    case EOCEarthDiscoveryType::AncientRuins: Suffix = TEXT("Ruins"); break;
    case EOCEarthDiscoveryType::HiddenCave: Suffix = TEXT("Caverns"); break;
    case EOCEarthDiscoveryType::DeepOceanTrench: Suffix = TEXT("Abyss"); break;
    case EOCEarthDiscoveryType::WildlifeSanctuary: Suffix = TEXT("Sanctuary"); break;
    case EOCEarthDiscoveryType::LostCity: Suffix = TEXT("City"); break;
    case EOCEarthDiscoveryType::ResearchOutpost: Suffix = TEXT("Observatory"); break;
    case EOCEarthDiscoveryType::CrashSite: Suffix = TEXT("Crash Site"); break;
    case EOCEarthDiscoveryType::UndergroundNetwork: Suffix = TEXT("Undercity"); break;
    case EOCEarthDiscoveryType::VolcanicCaldera: Suffix = TEXT("Caldera"); break;
    case EOCEarthDiscoveryType::AuroraField: Suffix = TEXT("Aurora Fields"); break;
    case EOCEarthDiscoveryType::AlienArtifact: Suffix = TEXT("Artifact"); break;
    case EOCEarthDiscoveryType::OrbitalElevator: Suffix = TEXT("Skyspire"); break;
    case EOCEarthDiscoveryType::Megastructure: Suffix = TEXT("Megastructure"); break;
    default: break;
    }
    return FText::FromString(FString::Printf(TEXT("%s %s"), Prefixes[Prefix], Suffix));
}

TArray<FOCEarthDiscovery> UOCEarthExperience::GenerateRegion(FIntPoint RegionCoordinate)
{
    if (const TArray<FOCEarthDiscovery>* Existing = GeneratedRegions.Find(RegionCoordinate))
        return *Existing;

    FRandomStream Random(MakeRegionSeed(RegionCoordinate, EarthSeed));
    TArray<FOCEarthDiscovery> RegionDiscoveries;
    const int32 Count = Random.RandRange(5, 9);
    const double RegionSizeCm = 15000.0;

    for (int32 Index = 0; Index < Count; ++Index)
    {
        FOCEarthDiscovery Discovery;
        Discovery.Id = FString::Printf(TEXT("earth:%d:%d:%d:%d"), EarthSeed, RegionCoordinate.X, RegionCoordinate.Y, Index);
        Discovery.Biome = RollBiome(Random);
        Discovery.Type = RollDiscovery(Discovery.Biome, Random);
        Discovery.Seed = Random.RandRange(1, MAX_int32);
        Discovery.Name = MakeDiscoveryName(Discovery.Type, Discovery.Seed);
        Discovery.LocalPosition = FVector(
            Random.FRandRange(-0.5f, 0.5f) * RegionSizeCm,
            Random.FRandRange(-0.5f, 0.5f) * RegionSizeCm,
            0.0);
        Discovery.RecommendedPlayerLevel = Random.RandRange(1, 30);
        Discovery.bRequiresSpecialEquipment =
            Discovery.Type == EOCEarthDiscoveryType::DeepOceanTrench ||
            Discovery.Type == EOCEarthDiscoveryType::VolcanicCaldera ||
            Discovery.Type == EOCEarthDiscoveryType::AuroraField;
        if (UWorld* World = GetWorld())
        {
            if (UGameInstance* GameInstance = World->GetGameInstance())
            {
                if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
                {
                    Discovery.bDiscovered = Save->HasDiscovery(Discovery.Id);
                }
            }
        }
        RegionDiscoveries.Add(Discovery);
        DiscoveryIndex.Add(Discovery.Id, Discovery);
    }

    GeneratedRegions.Add(RegionCoordinate, RegionDiscoveries);
    return RegionDiscoveries;
}

bool UOCEarthExperience::MarkDiscovered(const FString& DiscoveryId)
{
    FOCEarthDiscovery* Discovery = DiscoveryIndex.Find(DiscoveryId);
    if (!Discovery) return false;
    Discovery->bDiscovered = true;
    if (UWorld* World = GetWorld())
    {
        if (UGameInstance* GameInstance = World->GetGameInstance())
        {
            if (UOCExplorationSaveSubsystem* Save = GameInstance->GetSubsystem<UOCExplorationSaveSubsystem>())
            {
                if (Save->MarkDiscovery(DiscoveryId))
                {
                    Save->AddJournalEntry(FString::Printf(
                        TEXT("Earth discovery recorded: %s"), *Discovery->Name.ToString()));
                }
            }
        }
    }
    for (TPair<FIntPoint, TArray<FOCEarthDiscovery>>& Pair : GeneratedRegions)
    {
        for (FOCEarthDiscovery& Entry : Pair.Value)
        {
            if (Entry.Id == DiscoveryId)
            {
                Entry.bDiscovered = true;
            }
        }
    }
    return true;
}

TArray<FOCEarthDiscovery> UOCEarthExperience::GetDiscoveries() const
{
    TArray<FOCEarthDiscovery> Result;
    DiscoveryIndex.GenerateValueArray(Result);
    return Result;
}

FOCEarthWorldEvent UOCEarthExperience::GenerateWorldEvent(FIntPoint RegionCoordinate, int32 EventSlot) const
{
    FRandomStream Random(MakeRegionSeed(RegionCoordinate, EarthSeed) ^ (EventSlot * 7919));
    FOCEarthWorldEvent Event;
    Event.Id = FString::Printf(TEXT("event:%d:%d:%d"), RegionCoordinate.X, RegionCoordinate.Y, EventSlot);
    Event.Seed = Random.RandRange(1, MAX_int32);
    Event.DurationGameHours = Random.FRandRange(1.0f, 18.0f);

    switch (Random.RandRange(0, 8))
    {
    case 0: Event.Type = EOCEarthEventType::WildlifeMigration; Event.Title = FText::FromString(TEXT("Seasonal Wildlife Migration")); break;
    case 1: Event.Type = EOCEarthEventType::MeteorShower; Event.Title = FText::FromString(TEXT("Meteor Shower")); break;
    case 2: Event.Type = EOCEarthEventType::SolarStorm; Event.Title = FText::FromString(TEXT("Solar Storm Warning")); break;
    case 3: Event.Type = EOCEarthEventType::ExtremeWeather; Event.Title = FText::FromString(TEXT("Severe Weather Front")); break;
    case 4: Event.Type = EOCEarthEventType::ArchaeologicalBreakthrough; Event.Title = FText::FromString(TEXT("Archaeological Breakthrough")); break;
    case 5: Event.Type = EOCEarthEventType::FirstContactSignal; Event.Title = FText::FromString(TEXT("Unidentified Signal Detected")); break;
    case 6: Event.Type = EOCEarthEventType::PowerGridBlackout; Event.Title = FText::FromString(TEXT("Regional Power Failure")); break;
    case 7: Event.Type = EOCEarthEventType::EcosystemRecovery; Event.Title = FText::FromString(TEXT("Ecosystem Recovery")); break;
    default: Event.Type = EOCEarthEventType::UnstableAnomaly; Event.Title = FText::FromString(TEXT("Unstable Anomaly")); break;
    }
    return Event;
}
