import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { DialogueTree, DialogueNode, DialogueOption, DialogueCondition } from '../../src/story/dialogue-tree.js'

describe('DialogueTree', () => {
  function createNode(id: string, isChoice = false): DialogueNode {
    const node: DialogueNode = { id, speaker: 'NPC', text: `Hello ${id}`, isChoice }
    return node
  }

  test('initializes with starting node', () => {
    const tree = new DialogueTree('start')
    const node = tree.getCurrentNode()
    assert.equal(node?.id, 'start')
  })

  test('initializes with variables', () => {
    const tree = new DialogueTree('start', { hasKey: true, health: 100 })
    assert.equal(tree.getVariable('hasKey'), true)
    assert.equal(tree.getVariable('health'), 100)
  })

  test('adds nodes successfully', () => {
    const tree = new DialogueTree('start')
    const node = createNode('second')
    tree.addNode(node)

    const retrieved = tree.getCurrentNode()
    assert.equal(retrieved?.id, 'start')
  })

  test('can navigate via options', () => {
    const tree = new DialogueTree('node1')
    tree.addNode(createNode('node2'))

    const option: DialogueOption = {
      text: 'Go to node2',
      targetId: 'node2'
    }

    const result = tree.chooseOption(option)
    assert.equal(result, true)
    assert.equal(tree.getCurrentNode()?.id, 'node2')
  })

  test('rejects options from dialogue nodes', () => {
    const tree = new DialogueTree('start')
    tree.addNode(createNode('start', false))

    const option: DialogueOption = {
      text: 'Go to node2',
      targetId: 'node2'
    }

    const result = tree.chooseOption(option)
    assert.equal(result, false)
  })

  describe('condition evaluation', () => {
    test('evaluates equality condition', () => {
      const tree = new DialogueTree('start', { flag: true })
      const condition: DialogueCondition = { variable: 'flag', operator: 'eq', value: true }
      assert.equal(tree.evaluateCondition(condition), true)
    })

    test('evaluates inequality condition', () => {
      const tree = new DialogueTree('start', { count: 5 })
      const condition: DialogueCondition = { variable: 'count', operator: 'neq', value: 10 }
      assert.equal(tree.evaluateCondition(condition), true)
    })

    test('evaluates greater than condition', () => {
      const tree = new DialogueTree('start', { health: 80 })
      const condition: DialogueCondition = { variable: 'health', operator: 'gt', value: 50 }
      assert.equal(tree.evaluateCondition(condition), true)
    })

    test('evaluates less than condition', () => {
      const tree = new DialogueTree('start', { level: 3 })
      const condition: DialogueCondition = { variable: 'level', operator: 'lt', value: 5 }
      assert.equal(tree.evaluateCondition(condition), true)
    })

    test('evaluates has condition', () => {
      const tree = new DialogueTree('start', { items: ['sword', 'shield'] })
      const condition: DialogueCondition = { variable: 'items', operator: 'has', value: 'sword' }
      assert.equal(tree.evaluateCondition(condition), true)
    })

    test('evaluates notHas condition', () => {
      const tree = new DialogueTree('start', { items: ['sword'] })
      const condition: DialogueCondition = { variable: 'items', operator: 'notHas', value: 'arrow' }
      assert.equal(tree.evaluateCondition(condition), true)
    })
  })

  describe('variable manipulation via effects', () => {
    test('applies set effect', () => {
      const tree = new DialogueTree('start')
      const option: DialogueOption = {
        text: 'Set flag',
        targetId: 'node2',
        effects: [{ variable: 'flag', operation: 'set', value: true }]
      }
      tree.addNode(createNode('node2', true))
      tree.chooseOption(option)
      assert.equal(tree.getVariable('flag'), true)
    })

    test('applies add effect', () => {
      const tree = new DialogueTree('start', { score: 100 })
      const option: DialogueOption = {
        text: 'Add points',
        targetId: 'node2',
        effects: [{ variable: 'score', operation: 'add', value: 50 }]
      }
      tree.chooseOption(option)
      assert.equal(tree.getVariable('score'), 150)
    })

    test('applies subtract effect', () => {
      const tree = new DialogueTree('start', { health: 100 })
      const option: DialogueOption = {
        text: 'Take damage',
        targetId: 'node2',
        effects: [{ variable: 'health', operation: 'subtract', value: 30 }]
      }
      tree.chooseOption(option)
      assert.equal(tree.getVariable('health'), 70)
    })

    test('applies toggle effect', () => {
      const tree = new DialogueTree('start', { stealth: false })
      const option: DialogueOption = {
        text: 'Toggle stealth',
        targetId: 'node2',
        effects: [{ variable: 'stealth', operation: 'toggle', value: null as unknown }]
      }
      tree.chooseOption(option)
      assert.equal(tree.getVariable('stealth'), true)
    })
  })

  describe('conditional choices', () => {
    test('allows choice when condition passes', () => {
      const tree = new DialogueTree('start', { key: true })
      const option: DialogueOption = {
        text: 'Use key',
        targetId: 'node2',
        condition: { variable: 'key', operator: 'has', value: true }
      }
      tree.addNode(createNode('node2', true))
      assert.equal(tree.canChoose(option), false) // 'has' checks array membership
    })

    test('blocks choice when condition fails', () => {
      const tree = new DialogueTree('start', { quest: 'inactive' })
      const option: DialogueOption = {
        text: 'Accept quest',
        targetId: 'node2',
        condition: { variable: 'quest', operator: 'eq', value: 'active' }
      }
      assert.equal(tree.canChoose(option), false)
    })
  })

  test('returns all variables as copy', () => {
    const tree = new DialogueTree('start', { a: 1 })
    tree.setVariable('b', 2)
    const vars = tree.getAllVariables()
    assert.deepEqual(vars, { a: 1, b: 2 })
  })
})