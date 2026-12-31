import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { NarrativeScript, NarrativeNode } from '../../src/story/narrative-script.js'

describe('NarrativeScript', () => {
  test('loads a valid YAML script', () => {
    const script = new NarrativeScript()
    const content = `- id: start
type: dialogue
content: Hello, this is a test
`

    script.loadScript(content)
    const node = script.getNode('start')

    assert.equal(node?.id, 'start')
    assert.equal(node?.type, 'dialogue')
    assert.equal(node?.content, 'Hello, this is a test')
  })

  test('returns undefined for non-existent node', () => {
    const script = new NarrativeScript()
    assert.equal(script.getNode('nonexistent'), undefined)
  })

  test('parses nodes with next reference', () => {
    const script = new NarrativeScript()
    const content = `- id: first
type: choice
content: Choose
next: second

- id: second
type: dialogue
content: Response
`

    script.loadScript(content)

    const first = script.getNode('first')
    const second = script.getNode('second')

    assert.equal(first?.id, 'first')
    assert.equal(first?.next, 'second')
    assert.equal(second?.type, 'dialogue')
  })

  test('handles empty script', () => {
    const script = new NarrativeScript()
    script.loadScript('')
    assert.equal(script.getNode('anything'), undefined)
  })

  test('skips comment lines', () => {
    const script = new NarrativeScript()
    const content = `# This is a comment
- id: node1
type: dialogue
content: test content
`

    script.loadScript(content)
    const node = script.getNode('node1')

    assert.ok(node)
    assert.equal(node?.content, 'test content')
  })
})