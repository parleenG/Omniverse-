#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "OCWorldEnvironment.generated.h"

class UDirectionalLightComponent;
class USkyAtmosphereComponent;
class USkyLightComponent;
class UExponentialHeightFogComponent;
class USceneComponent;

UENUM(BlueprintType)
enum class EOCWeatherState : uint8
{
    Clear UMETA(DisplayName="Clear"),
    Overcast UMETA(DisplayName="Overcast"),
    Foggy UMETA(DisplayName="Foggy"),
    Rain UMETA(DisplayName="Rain")
};

/**
 * Lightweight, mobile-conscious world lighting and atmosphere controller.
 * Weather is currently represented by atmospheric parameters; precipitation
 * particles and audio belong to a later presentation layer.
 */
UCLASS()
class OMNIVERSECHRONICLES_API AOCWorldEnvironment : public AActor
{
    GENERATED_BODY()

public:
    AOCWorldEnvironment();

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Time", meta=(ClampMin="0.0", ClampMax="24.0"))
    float TimeOfDayHours = 9.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Time", meta=(ClampMin="0.0", ClampMax="4.0"))
    float HoursPerRealSecond = 0.025f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Time")
    bool bAdvanceTime = true;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Weather")
    EOCWeatherState Weather = EOCWeatherState::Clear;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Lighting", meta=(ClampMin="0.0", ClampMax="20.0"))
    float SunIntensity = 10.0f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Lighting", meta=(ClampMin="0.0", ClampMax="2.0"))
    float MoonlightIntensity = 0.22f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Lighting", meta=(ClampMin="0.0", ClampMax="5.0"))
    float DayAmbientIntensity = 0.8f;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Environment|Lighting", meta=(ClampMin="0.0", ClampMax="5.0"))
    float NightAmbientIntensity = 0.12f;

    UFUNCTION(BlueprintCallable, Category="Environment|Time")
    void SetTimeOfDay(float Hours);

    UFUNCTION(BlueprintCallable, Category="Environment|Weather")
    void SetWeather(EOCWeatherState NewWeather);

protected:
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

private:
    void UpdateSun();
    void ApplyWeather();

    float WeatherLightMultiplier = 1.0f;

    UPROPERTY(VisibleAnywhere, Category="Environment")
    TObjectPtr<USceneComponent> SceneRoot;

    UPROPERTY(VisibleAnywhere, Category="Environment|Lighting")
    TObjectPtr<UDirectionalLightComponent> SunLight;

    UPROPERTY(VisibleAnywhere, Category="Environment|Lighting")
    TObjectPtr<UDirectionalLightComponent> MoonLight;

    UPROPERTY(VisibleAnywhere, Category="Environment|Atmosphere")
    TObjectPtr<USkyAtmosphereComponent> SkyAtmosphere;

    UPROPERTY(VisibleAnywhere, Category="Environment|Atmosphere")
    TObjectPtr<USkyLightComponent> SkyLight;

    UPROPERTY(VisibleAnywhere, Category="Environment|Atmosphere")
    TObjectPtr<UExponentialHeightFogComponent> HeightFog;
};
