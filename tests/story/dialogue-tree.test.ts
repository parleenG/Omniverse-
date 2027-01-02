import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { DialogueSystem, DialogueNode, DialogueChoice, DialogueCondition, createDialogueTree, DialogueActionType, DialogueContext } from '../../src/story/dialogue-tree.js'

function createNode(id: string, choices: DialogueChoice[] = []): DialogueNode {
  return {
    id,
    speakerId: 'NPC',
    text: `Hello ${id}`,
    choices,
  }
}

function createContext(overrides: Partial<DialogueContext> = {}): DialogueContext {
  return {
    variables: {},
    playerId: 'player',
    npcId: 'npc1',
    currentTimeline: 'prime',
    isPrimeTimeline: true,
    activeQuests: new Set(),
    completedQuests: new Set(),
    inventory: [],
    relationships: {},
    stats: {},
    ...overrides,
  }
}

describe('DialogueSystem', () => {
  let system: DialogueSystem

  beforeEach(() => {
    system = new DialogueSystem()
  })

  test('registers and retrieves trees', () => {
    const tree = createDialogueTree('test', 'Test Tree', 'start', [createNode('start')])
    system.registerTree(tree)
    const retrieved = system.getTree('test')
    assert.equal(retrieved?.id, 'test')
    assert.equal(retrieved?.name, 'Test Tree')
  })

  test('starts dialogue at entry node', () => {
    const tree = createDialogueTree('test', 'Test', 'start', [createNode('start'), createNode('second')])
    system.registerTree(tree)

    const context = createContext()
    const node = system.startDialogue('test', context)
    assert.ok(node)
    assert.equal(node?.id, 'start')
    assert.equal(system.isDialogueActive(), true)
    assert.equal(system.getActiveDialogueId(), 'test')
  })

  test('returns null for unknown tree', () => {
    const context = createContext()
    const node = system.startDialogue('unknown', context)
    assert.equal(node, null)
  })

  test('navigates via choices', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Go to second',
      nextNodeId: 'second',
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    const nextNode = system.makeChoice('choice1', context)
    assert.ok(nextNode)
    assert.equal(nextNode?.id, 'second')
  })

  test('gets available choices', () => {
    const choice1: DialogueChoice = { id: 'c1', text: 'Option 1', nextNodeId: 'a' }
    const choice2: DialogueChoice = { id: 'c2', text: 'Option 2', nextNodeId: 'b' }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice1, choice2]),
      createNode('a'),
      createNode('b'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    const choices = system.getAvailableChoices(context)
    assert.equal(choices.length, 2)
  })

  test('evaluates conditions on nodes', () => {
    const condition: DialogueCondition = { variable: 'flag', operator: 'eq', value: true }
    const node: DialogueNode = {
      id: 'conditional',
      speakerId: 'NPC',
      text: 'Secret',
      conditions: [condition],
      choices: [],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start'),
      node,
    ])
    system.registerTree(tree)

    const context = createContext({ variables: { flag: true } })
    const nodeResult = system.startDialogue('test', context)
    // Node with unmet condition should be skipped
    assert.equal(nodeResult?.id, 'start')
  })

  test('evaluates choice conditions', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Need key',
      nextNodeId: 'second',
      conditions: [{ variable: 'hasKey', operator: 'eq', value: true }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ variables: { hasKey: false } })
    system.startDialogue('test', context)
    const choices = system.getAvailableChoices(context)
    assert.equal(choices.length, 0)

    const context2 = createContext({ variables: { hasKey: true } })
    system.startDialogue('test', context2)
    const choices2 = system.getAvailableChoices(context2)
    assert.equal(choices2.length, 1)
  })

  test('executes SET_VARIABLE action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Set flag',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.SET_VARIABLE, payload: { key: 'flag', value: true } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.variables.flag, true)
  })

  test('executes START_QUEST action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Start quest',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.START_QUEST, payload: { questId: 'quest1' } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.ok(context.activeQuests.has('quest1'))
  })

  test('executes COMPLETE_QUEST action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Complete quest',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.COMPLETE_QUEST, payload: { questId: 'quest1' } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ activeQuests: new Set(['quest1']) })
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.ok(context.completedQuests.has('quest1'))
    assert.ok(!context.activeQuests.has('quest1'))
  })

  test('executes GRANT_ITEM action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Get item',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.GRANT_ITEM, payload: { itemId: 'sword' } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.ok(context.inventory.includes('sword'))
  })

  test('executes MODIFY_RELATIONSHIP action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Improve relationship',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.MODIFY_RELATIONSHIP, payload: { npcId: 'npc1', change: 10 } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ relationships: { npc1: 0 } })
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.relationships.npc1, 10)
  })

  test('clamps relationship to [-100, 100]', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Max relationship',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.MODIFY_RELATIONSHIP, payload: { npcId: 'npc1', change: 200 } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ relationships: { npc1: 50 } })
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.relationships.npc1, 100)
  })

  test('executes MODIFY_THREAT action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Increase threat',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.MODIFY_THREAT, payload: { change: 25 } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ variables: { threat_level: 10 } })
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.variables.threat_level, 35)
  })

  test('clamps threat to [0, 100]', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Max threat',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.MODIFY_THREAT, payload: { change: 200 } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext({ variables: { threat_level: 80 } })
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.variables.threat_level, 100)
  })

  test('executes MODIFY_TIER action', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Change tier',
      nextNodeId: 'second',
      actions: [{ type: DialogueActionType.MODIFY_TIER, payload: { tier: 3 } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.makeChoice('choice1', context)
    assert.equal(context.variables.civilization_tier, 3)
  })

  test('ends dialogue when choice has no nextNodeId', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'End dialogue',
      actions: [{ type: DialogueActionType.SET_VARIABLE, payload: { key: 'ended', value: true } }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    const result = system.makeChoice('choice1', context)
    assert.equal(result, null)
    assert.equal(system.isDialogueActive(), false)
    assert.equal(context.variables.ended, true)
  })

  test('tracks dialogue history', () => {
    const choice: DialogueChoice = { id: 'c1', text: 'Next', nextNodeId: 'second' }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.makeChoice('c1', context)

    const history = system.getDialogueHistory()
    assert.equal(history.length, 2)
    assert.equal(history[0].nodeId, 'start')
    assert.equal(history[1].nodeId, 'second')
  })

  test('clears history', () => {
    const tree = createDialogueTree('test', 'Test', 'start', [createNode('start')])
    system.registerTree(tree)

    const context = createContext()
    system.startDialogue('test', context)
    system.clearHistory()
    assert.equal(system.getDialogueHistory().length, 0)
  })

  test('evaluates comparison operators', () => {
    const operators = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte'] as const
    const values = { eq: 5, neq: 3, gt: 3, gte: 5, lt: 7, lte: 5 }

    for (const op of operators) {
      const condition: DialogueCondition = { variable: 'num', operator: op, value: values[op] }
      const result = system['compareValues'](5, condition)
      assert.equal(result, true, `Operator ${op} should pass`)
    }
  })

  test('evaluates has and not_has on arrays', () => {
    const hasCondition: DialogueCondition = { variable: 'items', operator: 'has', value: 'sword' }
    const notHasCondition: DialogueCondition = { variable: 'items', operator: 'not_has', value: 'arrow' }

    const context = createContext({ variables: { items: ['sword', 'shield'] } })

    const hasResult = system['compareValues'](context.variables.items, hasCondition)
    const notHasResult = system['compareValues'](context.variables.items, notHasCondition)

    assert.equal(hasResult, true)
    assert.equal(notHasResult, true)
  })

  test('evaluates choice requirements', () => {
    const choice: DialogueChoice = {
      id: 'choice1',
      text: 'Requires quest',
      nextNodeId: 'second',
      requirements: [{ type: 'quest_active', value: 'quest1' }],
    }
    const tree = createDialogueTree('test', 'Test', 'start', [
      createNode('start', [choice]),
      createNode('second'),
    ])
    system.registerTree(tree)

    const context1 = createContext({ activeQuests: new Set() })
    system.startDialogue('test', context1)
    let choices = system.getAvailableChoices(context1)
    assert.equal(choices.length, 0)

    const context2 = createContext({ activeQuests: new Set(['quest1']) })
    system.startDialogue('test', context2)
    choices = system.getAvailableChoices(context2)
    assert.equal(choices.length, 1)
  })

  test('timeline variant selection', () => {
    const baseTree = createDialogueTree('base', 'Base', 'start', [createNode('start')])
    const variantNodes: DialogueNode[] = [{ id: 'start', speakerId: 'NPC', text: 'Variant text', choices: [] }]
    const variantTree = { ...baseTree, id: 'base_variant', nodes: new Map([['start', variantNodes[0]]]) }
    baseTree.timelineVariants = new Map([['alt', variantTree]])

    system.registerTree(baseTree)

    const contextPrime = createContext({ currentTimeline: 'prime', isPrimeTimeline: true })
    const nodePrime = system.startDialogue('base', contextPrime)
    assert.equal(nodePrime?.text, 'Hello start')

    const contextAlt = createContext({ currentTimeline: 'alt', isPrimeTimeline: false })
    const nodeAlt = system.startDialogue('base', contextAlt)
    assert.equal(nodeAlt?.text, 'Variant text')
  })
})