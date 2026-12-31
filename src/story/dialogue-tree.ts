/**
 * Branching dialogue system with choices and condition checks.
 * Supports multiverse-aware dialogue with timeline-specific variants.
 */

export interface DialogueNode {
  id: string;
  speakerId: string;
  text: string;
  conditions?: DialogueCondition[];
  choices: DialogueChoice[];
  metadata?: Record<string, unknown>;
}

export interface DialogueChoice {
  id: string;
  text: string;
  conditions?: DialogueCondition[];
  nextNodeId?: string;
  actions?: DialogueAction[];
  requirements?: ChoiceRequirement[];
}

export interface DialogueCondition {
  variable: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'has' | 'not_has';
  value: unknown;
}

export interface DialogueAction {
  type: DialogueActionType;
  payload?: Record<string, unknown>;
}

export interface ChoiceRequirement {
  type: 'quest_active' | 'quest_completed' | 'item' | 'stat' | 'relationship' | 'timeline';
  value: string | number;
}

export enum DialogueActionType {
  SET_VARIABLE = 'set_variable',
  START_QUEST = 'start_quest',
  COMPLETE_QUEST = 'complete_quest',
  GRANT_ITEM = 'grant_item',
  MODIFY_RELATIONSHIP = 'modify_relationship',
  TRIGGER_CUTSCENE = 'trigger_cutscene',
  TIME_TRAVEL = 'time_travel',
  UNLOCK_DIALOGUE = 'unlock_dialogue',
  MODIFY_THREAT = 'modify_threat',
  MODIFY_TIER = 'modify_tier',
}

export interface DialogueContext {
  variables: Record<string, unknown>;
  playerId: string;
  npcId: string;
  currentTimeline: string;
  isPrimeTimeline: boolean;
  activeQuests: Set<string>;
  completedQuests: Set<string>;
  inventory: string[];
  relationships: Record<string, number>;
  stats: Record<string, number>;
}

export interface DialogueTree {
  id: string;
  name: string;
  entryNodeId: string;
  nodes: Map<string, DialogueNode>;
  timelineVariants?: Map<string, DialogueTree>;
}

export class DialogueSystem {
  private trees: Map<string, DialogueTree> = new Map();
  private activeDialogue: { treeId: string; currentNodeId: string } | null = null;
  private dialogueHistory: DialogueEntry[] = [];

  public registerTree(tree: DialogueTree): void {
    this.trees.set(tree.id, tree);
  }

  public getTree(treeId: string): DialogueTree | undefined {
    return this.trees.get(treeId);
  }

  public startDialogue(treeId: string, context: DialogueContext): DialogueNode | null {
    const tree = this.trees.get(treeId);
    if (!tree) return null;

    let effectiveTree = tree;
    if (context.currentTimeline && tree.timelineVariants) {
      const variant = tree.timelineVariants.get(context.currentTimeline);
      if (variant) effectiveTree = variant;
    }

    const entryNode = effectiveTree.nodes.get(effectiveTree.entryNodeId);
    if (!entryNode) return null;

    const validNode = this.findFirstValidNode(effectiveTree, entryNode, context);
    if (!validNode) return null;

    this.activeDialogue = { treeId: effectiveTree.id, currentNodeId: validNode.id };
    this.dialogueHistory.push({
      nodeId: validNode.id,
      timestamp: Date.now(),
      timeline: context.currentTimeline,
    });

    return validNode;
  }

  private findFirstValidNode(tree: DialogueTree, node: DialogueNode, context: DialogueContext): DialogueNode | null {
    if (this.evaluateConditions(node.conditions, context)) {
      return node;
    }
    return null;
  }

  public getCurrentNode(context: DialogueContext): DialogueNode | null {
    if (!this.activeDialogue) return null;

    const tree = this.trees.get(this.activeDialogue.treeId);
    if (!tree) return null;

    let effectiveTree = tree;
    if (context.currentTimeline && tree.timelineVariants) {
      const variant = tree.timelineVariants.get(context.currentTimeline);
      if (variant) effectiveTree = variant;
    }

    return effectiveTree.nodes.get(this.activeDialogue.currentNodeId) ?? null;
  }

  public getAvailableChoices(context: DialogueContext): DialogueChoice[] {
    const node = this.getCurrentNode(context);
    if (!node) return [];

    return node.choices.filter(choice => this.evaluateChoice(choice, context));
  }

  public makeChoice(choiceId: string, context: DialogueContext): DialogueNode | null {
    if (!this.activeDialogue) return null;

    const node = this.getCurrentNode(context);
    if (!node) return null;

    const choice = node.choices.find(c => c.id === choiceId);
    if (!choice) return null;

    if (!this.evaluateChoice(choice, context)) return null;

    this.executeActions(choice.actions ?? [], context);

    if (choice.nextNodeId) {
      const tree = this.trees.get(this.activeDialogue.treeId);
      if (!tree) return null;

      let effectiveTree = tree;
      if (context.currentTimeline && tree.timelineVariants) {
        const variant = tree.timelineVariants.get(context.currentTimeline);
        if (variant) effectiveTree = variant;
      }

      const nextNode = effectiveTree.nodes.get(choice.nextNodeId);
      if (!nextNode) {
        this.endDialogue();
        return null;
      }

      const validNextNode = this.findFirstValidNode(effectiveTree, nextNode, context);
      if (!validNextNode) {
        this.endDialogue();
        return null;
      }

      this.activeDialogue.currentNodeId = validNextNode.id;
      this.dialogueHistory.push({
        nodeId: validNextNode.id,
        timestamp: Date.now(),
        timeline: context.currentTimeline,
      });

      return validNextNode;
    }

    this.endDialogue();
    return null;
  }

  public endDialogue(): void {
    this.activeDialogue = null;
  }

  public isDialogueActive(): boolean {
    return this.activeDialogue !== null;
  }

  public getActiveDialogueId(): string | null {
    return this.activeDialogue?.treeId ?? null;
  }

  public getDialogueHistory(): DialogueEntry[] {
    return [...this.dialogueHistory];
  }

  public clearHistory(): void {
    this.dialogueHistory = [];
  }

  private evaluateConditions(conditions: DialogueCondition[] | undefined, context: DialogueContext): boolean {
    if (!conditions) return true;

    for (const condition of conditions) {
      const contextValue = context.variables[condition.variable];
      if (!this.compareValues(contextValue, condition)) return false;
    }

    return true;
  }

  private evaluateChoice(choice: DialogueChoice, context: DialogueContext): boolean {
    if (choice.conditions && !this.evaluateConditions(choice.conditions, context)) {
      return false;
    }

    if (choice.requirements) {
      for (const req of choice.requirements) {
        if (!this.evaluateRequirement(req, context)) return false;
      }
    }

    return true;
  }

  private evaluateRequirement(req: ChoiceRequirement, context: DialogueContext): boolean {
    switch (req.type) {
      case 'quest_active':
        return context.activeQuests.has(req.value as string);
      case 'quest_completed':
        return context.completedQuests.has(req.value as string);
      case 'item':
        return context.inventory.includes(req.value as string);
      case 'stat': {
        const statValue = context.stats[req.value as string] ?? 0;
        return statValue > 0;
      }
      case 'relationship': {
        const relValue = context.relationships[req.value as string] ?? 0;
        return relValue >= 0;
      }
      case 'timeline':
        return context.currentTimeline === req.value;
      default:
        return false;
    }
  }

  private compareValues(actualValue: unknown, condition: DialogueCondition): boolean {
    switch (condition.operator) {
      case 'eq':
        return actualValue === condition.value;
      case 'neq':
        return actualValue !== condition.value;
      case 'gt':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue > condition.value;
      case 'gte':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue >= condition.value;
      case 'lt':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue < condition.value;
      case 'lte':
        return typeof actualValue === 'number' && typeof condition.value === 'number' && actualValue <= condition.value;
      case 'has':
        return Array.isArray(actualValue) && (actualValue as unknown[]).includes(condition.value);
      case 'not_has':
        return Array.isArray(actualValue) && !(actualValue as unknown[]).includes(condition.value);
      default:
        return false;
    }
  }

  private executeActions(actions: DialogueAction[], context: DialogueContext): void {
    for (const action of actions) {
      switch (action.type) {
        case DialogueActionType.SET_VARIABLE: {
          const { key, value } = action.payload ?? {};
          if (key) context.variables[key as string] = value;
          break;
        }
        case DialogueActionType.START_QUEST: {
          const { questId } = action.payload ?? {};
          if (questId) context.activeQuests.add(questId as string);
          break;
        }
        case DialogueActionType.COMPLETE_QUEST: {
          const { questId } = action.payload ?? {};
          if (questId) {
            context.activeQuests.delete(questId as string);
            context.completedQuests.add(questId as string);
          }
          break;
        }
        case DialogueActionType.GRANT_ITEM: {
          const { itemId } = action.payload ?? {};
          if (itemId) context.inventory.push(itemId as string);
          break;
        }
        case DialogueActionType.MODIFY_RELATIONSHIP: {
          const { npcId, change } = action.payload ?? {};
          if (npcId && typeof change === 'number') {
            const current = context.relationships[npcId as string] ?? 0;
            context.relationships[npcId as string] = Math.max(-100, Math.min(100, current + change));
          }
          break;
        }
        case DialogueActionType.MODIFY_THREAT: {
          const { change } = action.payload ?? {};
          if (typeof change === 'number') {
            const current = (context.variables['threat_level'] as number) ?? 0;
            context.variables['threat_level'] = Math.max(0, Math.min(100, current + change));
          }
          break;
        }
        case DialogueActionType.MODIFY_TIER: {
          const { tier } = action.payload ?? {};
          if (typeof tier === 'number') {
            context.variables['civilization_tier'] = tier;
          }
          break;
        }
      }
    }
  }
}

export interface DialogueEntry {
  nodeId: string;
  timestamp: number;
  timeline: string;
}

export function createDialogueTree(
  id: string,
  name: string,
  entryNodeId: string,
  nodes: DialogueNode[]
): DialogueTree {
  const nodeMap = new Map<string, DialogueNode>();
  for (const node of nodes) {
    nodeMap.set(node.id, node);
  }

  return {
    id,
    name,
    entryNodeId,
    nodes: nodeMap,
  };
}

export function createTimelineVariant(baseTree: DialogueTree, timelineId: string, variantNodes: DialogueNode[]): DialogueTree {
  const variantMap = new Map<string, DialogueNode>();

  for (const [key, node] of baseTree.nodes) {
    variantMap.set(key, { ...node });
  }

  for (const node of variantNodes) {
    variantMap.set(node.id, node);
  }

  return {
    ...baseTree,
    id: `${baseTree.id}_${timelineId}`,
    nodes: variantMap,
  };
}
