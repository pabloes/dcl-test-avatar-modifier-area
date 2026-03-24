import {
  engine,
  Transform,
  MeshRenderer,
  Material,
  TextShape,
  AvatarModifierArea,
  Entity,
  Billboard,
  BillboardMode
} from '@dcl/sdk/ecs'
import { Color4, Vector3, Quaternion } from '@dcl/sdk/math'

const AMT_HIDE_AVATARS = 0
const AMT_DISABLE_PASSPORTS = 1

const CORRIDOR_LENGTH = 10
const BOX_SIZE = { x: 4, y: 1, z: 4 }

interface CorridorConfig {
  x: number
  label: string
  modifier: number
  behavior: 'static' | 'moving' | 'scaling' | 'scale-area-anim'
  color: Color4
}

const corridors: CorridorConfig[] = [
  { x: 3, label: 'HIDE AVATARS\n(static)', modifier: AMT_HIDE_AVATARS, behavior: 'static', color: Color4.create(1, 0, 0, 0.3) },
  { x: 8, label: 'DISABLE PASSPORTS\n(static)', modifier: AMT_DISABLE_PASSPORTS, behavior: 'static', color: Color4.create(0, 0, 1, 0.3) },
  { x: 13, label: 'HIDE AVATARS\n(moving)', modifier: AMT_HIDE_AVATARS, behavior: 'moving', color: Color4.create(1, 0.5, 0, 0.3) },
  { x: 19, label: 'DISABLE PASSPORTS\n(moving)', modifier: AMT_DISABLE_PASSPORTS, behavior: 'moving', color: Color4.create(0, 0.5, 1, 0.3) },
  { x: 24, label: 'HIDE AVATARS\n(scale anim)', modifier: AMT_HIDE_AVATARS, behavior: 'scaling', color: Color4.create(1, 1, 0, 0.3) },
  { x: 29, label: 'DISABLE PASSPORTS\n(scale anim)', modifier: AMT_DISABLE_PASSPORTS, behavior: 'scaling', color: Color4.create(0, 1, 1, 0.3) },
  { x: 35, label: 'HIDE AVATARS\n(scale+area anim)', modifier: AMT_HIDE_AVATARS, behavior: 'scale-area-anim', color: Color4.create(0.5, 1, 0, 0.3) },
  { x: 40, label: 'DISABLE PASSPORTS\n(scale+area anim)', modifier: AMT_DISABLE_PASSPORTS, behavior: 'scale-area-anim', color: Color4.create(0.5, 0, 1, 0.3) },
]

const movingEntities: { entity: Entity; baseZ: number }[] = []
const scalingEntities: Entity[] = []
const scaleAreaAnimEntities: Entity[] = []

function createCorridor(config: CorridorConfig) {
  const centerZ = 8
  const centerY = BOX_SIZE.y / 2

  // Modifier area entity with visible box
  const modifierEntity = engine.addEntity()
  Transform.create(modifierEntity, {
    position: Vector3.create(config.x, centerY, centerZ),
    scale: Vector3.create(BOX_SIZE.x, BOX_SIZE.y, BOX_SIZE.z)
  })
  MeshRenderer.setBox(modifierEntity)
  Material.setPbrMaterial(modifierEntity, {
    albedoColor: config.color,
    transparencyMode: 2
  })
  AvatarModifierArea.create(modifierEntity, {
    area: Vector3.create(BOX_SIZE.x, BOX_SIZE.y, BOX_SIZE.z),
    modifiers: [config.modifier],
    excludeIds: []
  })

  // Sign at the back of the corridor
  // Sign background
  const signBg = engine.addEntity()
  Transform.create(signBg, {
    position: Vector3.create(config.x, 2.5, centerZ + CORRIDOR_LENGTH / 2 - 0.9),
    scale: Vector3.create(4, 2, 1)
  })
  MeshRenderer.setPlane(signBg)
  Material.setPbrMaterial(signBg, {
    albedoColor: Color4.Black(),

  })
  // Billboard.create(signBg, { billboardMode: BillboardMode.BM_Y })

  // Sign text
  const sign = engine.addEntity()
  Transform.create(sign, {
    position: Vector3.create(config.x, 2.5, centerZ + CORRIDOR_LENGTH / 2 - 0.99)
  })
  TextShape.create(sign, {
    text:`<b>${ config.label}</b>`,
    fontSize: 3,
    textColor: Color4.White(),
  })
  // Billboard.create(sign, { billboardMode: BillboardMode.BM_Y })

  // Floor indicator
  const floor = engine.addEntity()
  Transform.create(floor, {
    position: Vector3.create(config.x, 0.01, centerZ),
    scale: Vector3.create(4, CORRIDOR_LENGTH, 1),
    rotation: Quaternion.fromEulerDegrees(90, 0, 0)
  })
  MeshRenderer.setPlane(floor)
  Material.setPbrMaterial(floor, {
    albedoColor: Color4.create(config.color.r, config.color.g, config.color.b, 0.15),
    transparencyMode: 2
  })

  if (config.behavior === 'moving') {
    movingEntities.push({ entity: modifierEntity, baseZ: centerZ })
  } else if (config.behavior === 'scaling') {
    scalingEntities.push(modifierEntity)
  } else if (config.behavior === 'scale-area-anim') {
    scaleAreaAnimEntities.push(modifierEntity)
  }
}

let elapsed = 0

function animationSystem(dt: number) {
  elapsed += dt

  // Moving entities: oscillate along Z
  for (const { entity, baseZ } of movingEntities) {
    const transform = Transform.getMutable(entity)
    transform.position.z = baseZ + Math.sin(elapsed * 0.8) * 3
  }

  // Scaling entities: oscillate scale
  for (const entity of scalingEntities) {
    const transform = Transform.getMutable(entity)
    const t = (Math.sin(elapsed * 1.2) + 1) / 2 // 0 to 1
    const scaleXZ = 0.5 + t * (BOX_SIZE.x - 0.5) // 0.5 to 4
    transform.scale = Vector3.create(scaleXZ, BOX_SIZE.y, scaleXZ)
  }

  // Scale+area-anim entities: oscillate both transform.scale and AvatarModifierArea.area
  for (const entity of scaleAreaAnimEntities) {
    const t = (Math.sin(elapsed * 1.2) + 1) / 2 // 0 to 1
    const size = 0.5 + t * (BOX_SIZE.x - 0.5) // 0.5 to 4
    const transform = Transform.getMutable(entity)
    transform.scale = Vector3.create(size, BOX_SIZE.y, size)
    const modifier = AvatarModifierArea.getMutable(entity)
    modifier.area = Vector3.create(size, BOX_SIZE.y, size)
  }
}

function createParentChildCorridor(x: number, label: string, modifier: number, color: Color4) {
  const centerZ = 8
  const centerY = BOX_SIZE.y / 2
  const depth = CORRIDOR_LENGTH

  // Parent entity at the start of the corridor
  const parent = engine.addEntity()
  Transform.create(parent, {
    position: Vector3.create(x, centerY, 0 + depth / 2)
  })
  MeshRenderer.setBox(parent)
  Material.setPbrMaterial(parent, {
    albedoColor: Color4.create(1, 1, 1, 0.2),
    transparencyMode: 2
  })

  // Child with modifier area, offset +6 in z from parent
  const child = engine.addEntity()
  Transform.create(child, {
    position: Vector3.create(0, 0, 6),
    scale: Vector3.create(BOX_SIZE.x, BOX_SIZE.y, BOX_SIZE.z),
    parent: parent
  })
  MeshRenderer.setBox(child)
  Material.setPbrMaterial(child, {
    albedoColor: color,
    transparencyMode: 2
  })
  AvatarModifierArea.create(child, {
    area: Vector3.create(BOX_SIZE.x, BOX_SIZE.y, BOX_SIZE.z),
    modifiers: [modifier],
    excludeIds: []
  })

  // Sign background
  const signBg = engine.addEntity()
  Transform.create(signBg, {
    position: Vector3.create(x, 2.5, centerZ + depth / 2 - 0.9),
    scale: Vector3.create(4, 2, 1)
  })
  MeshRenderer.setPlane(signBg)
  Material.setPbrMaterial(signBg, {
    albedoColor: Color4.Black(),
  })

  // Sign text
  const sign = engine.addEntity()
  Transform.create(sign, {
    position: Vector3.create(x, 2.5, centerZ + depth / 2 - 0.99)
  })
  TextShape.create(sign, {
    text: `<b>${label}</b>`,
    fontSize: 3,
    textColor: Color4.White(),
  })

  // Floor indicator
  const floor = engine.addEntity()
  Transform.create(floor, {
    position: Vector3.create(x, 0.01, centerZ),
    scale: Vector3.create(4, depth, 1),
    rotation: Quaternion.fromEulerDegrees(90, 0, 0)
  })
  MeshRenderer.setPlane(floor)
  Material.setPbrMaterial(floor, {
    albedoColor: Color4.create(color.r, color.g, color.b, 0.15),
    transparencyMode: 2
  })
}

export function main() {
  for (const config of corridors) {
    createCorridor(config)
  }

  // Parent-child corridors
  createParentChildCorridor(46, 'HIDE AVATARS\n(child of parent)', AMT_HIDE_AVATARS, Color4.create(0.8, 0, 0.5, 0.3))
  createParentChildCorridor(51, 'DISABLE PASSPORTS\n(child of parent)', AMT_DISABLE_PASSPORTS, Color4.create(0, 0.5, 0.8, 0.3))

  engine.addSystem(animationSystem)
}