import unreal

ASSET_PATH = "/Game/Materials/M_TerrainVertexColor"

def create_or_update_terrain_material():
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    material = unreal.EditorAssetLibrary.load_asset(ASSET_PATH)

    if material is None:
        factory = unreal.MaterialFactoryNew()
        material = asset_tools.create_asset(
            "M_TerrainVertexColor",
            "/Game/Materials",
            unreal.Material,
            factory
        )

    if material is None:
        raise RuntimeError("Could not create M_TerrainVertexColor")

    material.set_editor_property("blend_mode", unreal.BlendMode.BLEND_OPAQUE)
    material.set_editor_property("two_sided", False)

    expressions = list(material.get_editor_property("expressions"))
    for expression in expressions:
        unreal.MaterialEditingLibrary.delete_material_expression(material, expression)

    vertex_color = unreal.MaterialEditingLibrary.create_material_expression(
        material, unreal.MaterialExpressionVertexColor, -420, 0
    )
    roughness = unreal.MaterialEditingLibrary.create_material_expression(
        material, unreal.MaterialExpressionConstant, -420, 180
    )
    metallic = unreal.MaterialEditingLibrary.create_material_expression(
        material, unreal.MaterialExpressionConstant, -420, 300
    )

    roughness.set_editor_property("r", 0.88)
    metallic.set_editor_property("r", 0.0)

    unreal.MaterialEditingLibrary.connect_material_property(
        vertex_color, "RGB", unreal.MaterialProperty.MP_BASE_COLOR
    )
    unreal.MaterialEditingLibrary.connect_material_property(
        roughness, "", unreal.MaterialProperty.MP_ROUGHNESS
    )
    unreal.MaterialEditingLibrary.connect_material_property(
        metallic, "", unreal.MaterialProperty.MP_METALLIC
    )

    unreal.MaterialEditingLibrary.recompile_material(material)
    unreal.EditorAssetLibrary.save_loaded_asset(material)
    unreal.log("Created/saved /Game/Materials/M_TerrainVertexColor")


def create_river_material():
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    river_path = "/Game/Materials/M_RiverWater"
    river = unreal.EditorAssetLibrary.load_asset(river_path)
    if river is None:
        river = asset_tools.create_asset(
            "M_RiverWater", "/Game/Materials", unreal.Material, unreal.MaterialFactoryNew()
        )
    if river is None:
        raise RuntimeError("Could not create M_RiverWater")

    for expression in list(river.get_editor_property("expressions")):
        unreal.MaterialEditingLibrary.delete_material_expression(river, expression)

    river.set_editor_property("blend_mode", unreal.BlendMode.BLEND_TRANSLUCENT)
    river.set_editor_property("two_sided", True)

    water_color = unreal.MaterialEditingLibrary.create_material_expression(
        river, unreal.MaterialExpressionConstant3Vector, -420, 0
    )
    water_color.set_editor_property("constant", unreal.LinearColor(0.055, 0.24, 0.28, 1.0))

    roughness = unreal.MaterialEditingLibrary.create_material_expression(
        river, unreal.MaterialExpressionConstant, -420, 160
    )
    roughness.set_editor_property("r", 0.12)

    opacity = unreal.MaterialEditingLibrary.create_material_expression(
        river, unreal.MaterialExpressionConstant, -420, 300
    )
    opacity.set_editor_property("r", 0.72)

    unreal.MaterialEditingLibrary.connect_material_property(
        water_color, "", unreal.MaterialProperty.MP_BASE_COLOR
    )
    unreal.MaterialEditingLibrary.connect_material_property(
        roughness, "", unreal.MaterialProperty.MP_ROUGHNESS
    )
    unreal.MaterialEditingLibrary.connect_material_property(
        opacity, "", unreal.MaterialProperty.MP_OPACITY
    )
    unreal.MaterialEditingLibrary.recompile_material(river)
    unreal.EditorAssetLibrary.save_loaded_asset(river)
    unreal.log("Created/saved /Game/Materials/M_RiverWater")

create_or_update_terrain_material()
create_river_material()
