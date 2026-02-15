import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface TelegramUpdate {
  update_id: number
  message?: {
    message_id: number
    from: {
      id: number
      is_bot: boolean
      first_name: string
      last_name?: string
      username?: string
      language_code?: string
    }
    chat: {
      id: number
      type: string
    }
    date: number
    text?: string
  }
  callback_query?: {
    id: string
    from: {
      id: number
      first_name: string
      last_name?: string
      username?: string
    }
    message: {
      message_id: number
      chat: {
        id: number
      }
    }
    data: string
  }
}

interface FlowNode {
  id: string
  type: string
  data: {
    label?: string
    content?: string
    imageUrl?: string
    buttons?: Array<{
      id: string
      label: string
      targetNodeId?: string
      addTags?: string[]
      removeTags?: string[]
      buttonType?: 'inline' | 'keyboard'
      url?: string
      rowIndex?: number
    }>
    // Condition node data
    conditionType?: string
    conditionValue?: string
    variableName?: string
    // Action node data
    actionType?: string
    variableValue?: string
    incrementBy?: number
    tagName?: string
    // Delay node data
    duration?: number
    unit?: string
    // Webhook node data
    url?: string
    body?: string
    // Message mode data
    messageMode?: string
    inputTimeout?: number
    inputTimeoutUnit?: string
    fallbackNodeId?: string
    // Checklist node data
    checklistItems?: Array<{
      id: string
      label: string
      value: string
      linkedTag: string
    }>
    draftVariable?: string
    doneButtonLabel?: string
    doneTargetNodeId?: string
    selectedIcon?: string
    unselectedIcon?: string
    initFromTags?: boolean
    selectionMode?: 'single' | 'multiple' // Checklist selection mode
  }
  position: { x: number; y: number }
}

interface FlowEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string
}

interface FlowContent {
  nodes: FlowNode[]
  edges: FlowEdge[]
}

interface TelegramUser {
  id: string
  tags: string[] | null
  custom_vars: Record<string, unknown> | null
}

// Normalize string to lowercase for consistent data handling
function normalizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.toLowerCase().trim()
  }
  return value
}

// Replace variables in text with actual values
// Supports: {{variable}}, {{user.first_name}}, {{user.username}}, {{user.id}}, etc.
function replaceVariables(
  text: string, 
  userVars: Record<string, unknown>,
  systemVars: Record<string, unknown>
): string {
  let result = text
  
  // Replace user.* system variables (e.g., {{user.first_name}}, {{user.username}})
  result = result.replace(/\{\{user\.(\w+)\}\}/g, (match, key) => {
    if (key in systemVars) {
      return String(systemVars[key] || '')
    }
    return match
  })
  
  // Replace direct system variables
  for (const [key, value] of Object.entries(systemVars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value))
  }
  
  // Replace user variables
  for (const [key, value] of Object.entries(userVars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value))
  }
  
  return result
}

// Helper to log a button click event for scenario analytics
async function logButtonClickEvent(
  supabase: ReturnType<typeof createClient>,
  botId: string,
  flowId: string,
  sourceNodeId: string,
  buttonLabel: string,
  telegramUserDbId: string,
) {
  try {
    await supabase
      .from('events')
      .insert({
        bot_id: botId,
        type: 'button_click',
        flow_id: flowId,
        button_label: buttonLabel,
        telegram_user_id: telegramUserDbId,
        payload: {
          node_id: sourceNodeId,
          button_label: buttonLabel,
          flow_id: flowId,
        }
      })
    console.log(`[telegram-webhook] Logged button_click: node=${sourceNodeId}, label="${buttonLabel}"`)
  } catch (err) {
    console.error('[telegram-webhook] Error logging button click event:', err)
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const pathParts = url.pathname.split('/')
    const botId = pathParts[pathParts.length - 1]

    console.log(`[telegram-webhook] Received request for bot: ${botId}`)

    if (!botId || botId === 'telegram-webhook') {
      console.error('[telegram-webhook] No bot ID provided')
      return new Response(JSON.stringify({ error: 'Bot ID required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const update: TelegramUpdate = await req.json()
    console.log('[telegram-webhook] Update received:', JSON.stringify(update))

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get bot data
    const { data: bot, error: botError } = await supabase
      .from('bots')
      .select('*')
      .eq('id', botId)
      .single()

    if (botError || !bot) {
      console.error('[telegram-webhook] Bot not found:', botError)
      return new Response(JSON.stringify({ error: 'Bot not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (bot.status !== 'active') {
      console.log('[telegram-webhook] Bot is not active')
      return new Response(JSON.stringify({ ok: true, message: 'Bot is inactive' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Get the active flow for this bot
    const { data: flows, error: flowsError } = await supabase
      .from('flows')
      .select('*')
      .eq('bot_id', botId)
      .eq('is_active', true)
      .limit(1)

    let flow = flows?.[0]

    // If no active flow, get the first flow
    if (!flow) {
      const { data: anyFlows } = await supabase
        .from('flows')
        .select('*')
        .eq('bot_id', botId)
        .order('created_at', { ascending: true })
        .limit(1)
      
      flow = anyFlows?.[0]
    }

    if (!flow) {
      console.log('[telegram-webhook] No flows configured for bot')
      return new Response(JSON.stringify({ ok: true, message: 'No flows configured' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const flowContent = flow.content as FlowContent
    console.log('[telegram-webhook] Flow loaded with', flowContent.nodes.length, 'nodes and', flowContent.edges.length, 'edges')

    // Determine telegram user info
    let telegramUserId: number
    let chatId: number
    let messageText: string | undefined
    let callbackData: string | undefined
    let firstName: string | undefined
    let lastName: string | undefined
    let username: string | undefined
    let languageCode: string | undefined

    if (update.message) {
      telegramUserId = update.message.from.id
      chatId = update.message.chat.id
      messageText = update.message.text
      firstName = update.message.from.first_name
      lastName = update.message.from.last_name
      username = update.message.from.username
      languageCode = update.message.from.language_code
    } else if (update.callback_query) {
      telegramUserId = update.callback_query.from.id
      chatId = update.callback_query.message.chat.id
      callbackData = update.callback_query.data
      firstName = update.callback_query.from.first_name
      lastName = update.callback_query.from.last_name
      username = update.callback_query.from.username
    } else {
      console.log('[telegram-webhook] Unsupported update type')
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Upsert telegram user with all basic data
    const { data: telegramUser } = await supabase
      .from('telegram_users')
      .upsert({
        bot_id: botId,
        telegram_id: telegramUserId,
        first_name: firstName,
        last_name: lastName,
        username: username,
        language: languageCode,
        last_active: new Date().toISOString(),
      }, { onConflict: 'bot_id,telegram_id' })
      .select()
      .single()

    // Get current user data for tags and variables
    const { data: currentUserData } = await supabase
      .from('telegram_users')
      .select('id, tags, custom_vars')
      .eq('bot_id', botId)
      .eq('telegram_id', telegramUserId)
      .single()

    const userData: TelegramUser = currentUserData || { id: '', tags: [], custom_vars: {} }
    let userTags = userData.tags || []
    let userVars = (userData.custom_vars || {}) as Record<string, unknown>

    // System variables - available for use in messages
    // Supports both {{first_name}} and {{user.first_name}} syntax
    const systemVars: Record<string, unknown> = {
      user_id: telegramUserId,
      id: telegramUserId, // alias for user.id
      username: username || '',
      first_name: firstName || '',
      last_name: lastName || '',
      language: languageCode || '',
      input: messageText ? normalizeValue(messageText) : '', // User's input is normalized and available as {{input}}
      raw_input: messageText || '', // Raw input without normalization
    }

    // Get or create session
    const { data: existingSession } = await supabase
      .from('bot_sessions')
      .select('*')
      .eq('bot_id', botId)
      .eq('telegram_user_id', telegramUserId)
      .single()

    let currentNodeId = existingSession?.current_node_id
    let sessionVariables = existingSession?.variables || {}

    // Find the start node
    const startNode = flowContent.nodes.find(n => n.type === 'start')
    if (!startNode) {
      console.error('[telegram-webhook] No start node found in flow')
      return new Response(JSON.stringify({ error: 'Invalid flow - no start node' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Helper function to find next node via edge
    const findNextNode = (sourceNodeId: string, sourceHandle?: string): FlowNode | null => {
      const edge = flowContent.edges.find(e => {
        if (e.source !== sourceNodeId) return false
        if (sourceHandle && e.sourceHandle !== sourceHandle) return false
        if (!sourceHandle && e.sourceHandle) return false // Don't match edges with handles if no handle specified
        return true
      })
      if (!edge) {
        // Try without handle restriction as fallback
        const fallbackEdge = flowContent.edges.find(e => e.source === sourceNodeId)
        if (!fallbackEdge) return null
        return flowContent.nodes.find(n => n.id === fallbackEdge.target) || null
      }
      return flowContent.nodes.find(n => n.id === edge.target) || null
    }

    // Helper function to process a node and continue the flow
    const processNode = async (node: FlowNode): Promise<{ next: FlowNode | null, shouldStop: boolean, delay?: { duration: number, unit: string } }> => {
      console.log(`[telegram-webhook] Processing node: ${node.id} (${node.type})`)
      
      switch (node.type) {
        case 'condition': {
          const conditionType = node.data.conditionType || 'has_tag'
          const conditionValue = String(normalizeValue(node.data.conditionValue || ''))
          const variableName = node.data.variableName || ''
          
          let conditionResult = false
          
          switch (conditionType) {
            case 'has_tag': {
              const normalizedUserTags = userTags.map(t => String(normalizeValue(t)))
              conditionResult = normalizedUserTags.includes(conditionValue)
              console.log(`[telegram-webhook] Condition has_tag "${conditionValue}": ${conditionResult} (normalized tags: ${JSON.stringify(normalizedUserTags)})`)
              break
            }
            case 'variable_equals': {
              const userValue = String(normalizeValue(userVars[variableName]))
              conditionResult = userValue === conditionValue
              console.log(`[telegram-webhook] Condition variable "${variableName}" == "${conditionValue}": ${conditionResult} (normalized actual: "${userValue}")`)
              break
            }
            case 'variable_exists': {
              const varValue = userVars[variableName]
              conditionResult = varValue !== undefined && varValue !== null
              console.log(`[telegram-webhook] Condition variable "${variableName}" exists: ${conditionResult} (value: ${varValue})`)
              break
            }
            case 'variable_not_exists': {
              const varValue = userVars[variableName]
              conditionResult = varValue === undefined || varValue === null
              console.log(`[telegram-webhook] Condition variable "${variableName}" not exists: ${conditionResult} (value: ${varValue})`)
              break
            }
            case 'variable_gt': {
              const userValue = Number(userVars[variableName]) || 0
              const compareValue = Number(node.data.conditionValue) || 0
              conditionResult = userValue > compareValue
              console.log(`[telegram-webhook] Condition variable "${variableName}" (${userValue}) > ${compareValue}: ${conditionResult}`)
              break
            }
            case 'variable_gte': {
              const userValue = Number(userVars[variableName]) || 0
              const compareValue = Number(node.data.conditionValue) || 0
              conditionResult = userValue >= compareValue
              console.log(`[telegram-webhook] Condition variable "${variableName}" (${userValue}) >= ${compareValue}: ${conditionResult}`)
              break
            }
            case 'variable_lt': {
              const userValue = Number(userVars[variableName]) || 0
              const compareValue = Number(node.data.conditionValue) || 0
              conditionResult = userValue < compareValue
              console.log(`[telegram-webhook] Condition variable "${variableName}" (${userValue}) < ${compareValue}: ${conditionResult}`)
              break
            }
            case 'variable_lte': {
              const userValue = Number(userVars[variableName]) || 0
              const compareValue = Number(node.data.conditionValue) || 0
              conditionResult = userValue <= compareValue
              console.log(`[telegram-webhook] Condition variable "${variableName}" (${userValue}) <= ${compareValue}: ${conditionResult}`)
              break
            }
            default:
              console.log(`[telegram-webhook] Unknown condition type: ${conditionType}`)
          }
          
          const handleId = conditionResult ? 'yes' : 'no'
          return { next: findNextNode(node.id, handleId), shouldStop: false }
        }
        
        case 'action': {
          const actionType = node.data.actionType || 'set_variable'
          const variableName = node.data.variableName || ''
          const rawVariableValue = node.data.variableValue || ''
          const incrementBy = node.data.incrementBy || 1
          const rawTagName = node.data.tagName || ''
          
          const variableValueWithVars = replaceVariables(rawVariableValue, userVars, systemVars)
          const tagNameWithVars = replaceVariables(rawTagName, userVars, systemVars)
          
          const normalizedVariableValue = String(normalizeValue(variableValueWithVars))
          const normalizedTagName = String(normalizeValue(tagNameWithVars))
          
          switch (actionType) {
            case 'set_variable':
              if (variableName) {
                userVars[variableName] = normalizedVariableValue
                console.log(`[telegram-webhook] Set variable "${variableName}" = "${normalizedVariableValue}" (normalized from "${variableValueWithVars}")`)
              }
              break
            case 'increment_variable':
              if (variableName) {
                const currentValue = Number(userVars[variableName]) || 0
                userVars[variableName] = currentValue + incrementBy
                console.log(`[telegram-webhook] Increment variable "${variableName}" by ${incrementBy}, new value: ${userVars[variableName]}`)
              }
              break
            case 'add_tag':
              if (normalizedTagName) {
                const normalizedUserTags = userTags.map(t => String(normalizeValue(t)))
                if (!normalizedUserTags.includes(normalizedTagName)) {
                  userTags = [...userTags, normalizedTagName]
                  console.log(`[telegram-webhook] Added normalized tag "${normalizedTagName}"`)
                }
              }
              break
            case 'remove_tag':
              if (normalizedTagName) {
                userTags = userTags.filter(t => String(normalizeValue(t)) !== normalizedTagName)
                console.log(`[telegram-webhook] Removed tag "${normalizedTagName}"`)
              }
              break
          }
          
          // Save updated user data
          await supabase
            .from('telegram_users')
            .update({ 
              tags: userTags,
              custom_vars: userVars 
            })
            .eq('bot_id', botId)
            .eq('telegram_id', telegramUserId)
          
          // Continue to next node
          return { next: findNextNode(node.id), shouldStop: false }
        }
        
        case 'webhook': {
          const webhookUrl = node.data.url
          const bodyTemplate = node.data.body || '{}'
          
          if (webhookUrl) {
            try {
              const body = replaceVariables(bodyTemplate, userVars, systemVars)
              
              console.log(`[telegram-webhook] Sending webhook to ${webhookUrl}:`, body)
              
              await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: body
              })
            } catch (error) {
              console.error('[telegram-webhook] Webhook error:', error)
            }
          }
          
          return { next: findNextNode(node.id), shouldStop: false }
        }
        
        case 'delay': {
          const duration = node.data.duration || 1
          const unit = node.data.unit || 'seconds'
          console.log(`[telegram-webhook] Delay node - ${duration} ${unit}`)
          return { 
            next: findNextNode(node.id), 
            shouldStop: true, 
            delay: { duration, unit } 
          }
        }
        
        case 'message': {
          return { next: null, shouldStop: true }
        }
        
        case 'checklist': {
          return { next: null, shouldStop: true }
        }
        
        default:
          return { next: findNextNode(node.id), shouldStop: false }
      }
    }

    // Function to send a message node's content
    const sendMessageNode = async (messageNode: FlowNode) => {
      const content = replaceVariables(messageNode.data.content || 'No message content', userVars, systemVars)
      const imageUrl = messageNode.data.imageUrl
      const allButtons = messageNode.data.buttons || []
      const messageMode = messageNode.data.messageMode || 'send'
      const inputTimeout = messageNode.data.inputTimeout || 0
      const inputTimeoutUnit = messageNode.data.inputTimeoutUnit || 'minutes'
      const fallbackNodeId = messageNode.data.fallbackNodeId || ''
      
      // Separate buttons by type
      const inlineButtons = allButtons.filter(btn => btn.buttonType === 'inline' || !btn.buttonType)
      const keyboardButtons = allButtons.filter(btn => btn.buttonType === 'keyboard')
      
      // Build inline keyboard for inline buttons (with URL support)
      let inlineKeyboard: Array<Array<{ text: string; callback_data?: string; url?: string }>> | undefined
      if (inlineButtons.length > 0) {
        inlineKeyboard = inlineButtons.map(btn => {
          if (btn.url) {
            // URL button - opens external link
            return [{ text: btn.label, url: btn.url }]
          } else {
            // Callback button - navigates to node
            return [{ text: btn.label, callback_data: `${btn.targetNodeId || messageNode.id}|${btn.id}` }]
          }
        })
      }
      
      // Build reply keyboard for keyboard buttons (grouped by rowIndex)
      let replyMarkup: Record<string, unknown> | undefined
      if (keyboardButtons.length > 0) {
        // Group buttons by row
        const rows: Record<number, typeof keyboardButtons> = {}
        keyboardButtons.forEach(btn => {
          const row = btn.rowIndex || 0
          if (!rows[row]) rows[row] = []
          rows[row].push(btn)
        })
        
        // Build keyboard rows
        const keyboardRows = Object.entries(rows)
          .sort(([a], [b]) => parseInt(a) - parseInt(b))
          .map(([_, btns]) => btns.map(btn => ({ text: btn.label })))
        
        replyMarkup = {
          keyboard: keyboardRows,
          resize_keyboard: true,
          one_time_keyboard: false // Keyboard buttons persist
        }
        
        // Store button mapping for keyboard buttons
        sessionVariables = {
          ...sessionVariables,
          _buttonMapping: keyboardButtons.reduce((acc, btn) => {
            acc[btn.label] = { 
              targetNodeId: btn.targetNodeId, 
              buttonId: btn.id,
              url: btn.url,
              sourceNodeId: messageNode.id // Track source node for analytics
            }
            return acc
          }, {} as Record<string, { targetNodeId?: string, buttonId: string, url?: string, sourceNodeId: string }>)
        }
      } else if (inlineButtons.length === 0) {
        // No buttons at all - remove keyboard
        replyMarkup = { remove_keyboard: true }
        delete sessionVariables._buttonMapping
      }
      
      // Store message mode in session for later reference
      sessionVariables._awaitingInput = messageMode === 'input'
      sessionVariables._currentMessageNodeId = messageNode.id
      
      // Send the message with appropriate markup
      if (imageUrl) {
        await sendPhotoWithButtons(bot.token_encrypted, chatId, imageUrl, content, inlineKeyboard, replyMarkup)
      } else {
        await sendMessageWithButtons(bot.token_encrypted, chatId, content, inlineKeyboard, replyMarkup)
      }
      
      // Schedule timeout fallback for input mode if configured
      if (messageMode === 'input' && inputTimeout > 0 && fallbackNodeId) {
        const delayMs = calculateDelayMs(inputTimeout, inputTimeoutUnit)
        const executeAt = new Date(Date.now() + delayMs)
        
        await supabase
          .from('delayed_messages')
          .insert({
            bot_id: botId,
            telegram_user_id: telegramUserId,
            chat_id: chatId,
            node_id: fallbackNodeId,
            flow_id: flow.id,
            execute_at: executeAt.toISOString(),
            status: 'pending'
          })
        
        console.log(`[telegram-webhook] Scheduled input timeout fallback for ${executeAt.toISOString()} to node ${fallbackNodeId}`)
      }
      
      // Return info about whether to continue
      const hasButtons = inlineButtons.length > 0 || keyboardButtons.length > 0
      return {
        hasButtons,
        isInputMode: messageMode === 'input'
      }
    }

    // Function to traverse flow until we reach a message/checklist node or delay
    const traverseFlow = async (startingNode: FlowNode): Promise<{ messageNode: FlowNode | null, delay?: { duration: number, unit: string, nextNodeId: string } }> => {
      let currentNode: FlowNode | null = startingNode
      let iterations = 0
      const maxIterations = 50 // Prevent infinite loops
      
      while (currentNode && iterations < maxIterations) {
        iterations++
        
        if (currentNode.type === 'message' || currentNode.type === 'checklist') {
          return { messageNode: currentNode }
        }
        
        const result = await processNode(currentNode)
        
        if (result.delay && result.next) {
          return { 
            messageNode: null, 
            delay: { 
              ...result.delay, 
              nextNodeId: result.next.id 
            } 
          }
        }
        
        currentNode = result.next
      }
      
      return { messageNode: null }
    }

    // Function to send a checklist node with inline keyboard
    const sendChecklistNode = async (checklistNode: FlowNode, messageId?: number): Promise<{ sentMessageId: number }> => {
      const content = replaceVariables(checklistNode.data.content || 'Select items:', userVars, systemVars)
      const items = checklistNode.data.checklistItems || []
      const draftVariable = checklistNode.data.draftVariable || 'selection_draft'
      const doneButtonLabel = checklistNode.data.doneButtonLabel || 'Done'
      const selectedIcon = checklistNode.data.selectedIcon || '☑'
      const unselectedIcon = checklistNode.data.unselectedIcon || '☐'
      const initFromTags = checklistNode.data.initFromTags !== false
      
      // Initialize draft from existing tags or session variable
      let draft: string[] = []
      if (sessionVariables[`_checklist_${checklistNode.id}`]) {
        draft = sessionVariables[`_checklist_${checklistNode.id}`] as string[]
      } else if (initFromTags) {
        const normalizedUserTags = userTags.map(t => String(normalizeValue(t)))
        draft = items
          .filter(item => normalizedUserTags.includes(String(normalizeValue(item.linkedTag))))
          .map(item => item.value)
      }
      
      sessionVariables[`_checklist_${checklistNode.id}`] = draft
      sessionVariables._checklistNodeId = checklistNode.id
      sessionVariables._checklistItems = items
      
      const inlineKeyboard = [
        ...items.map(item => {
          const isSelected = draft.includes(item.value)
          return [{
            text: `${isSelected ? selectedIcon : unselectedIcon} ${item.label}`,
            callback_data: `chk:${checklistNode.id}:${item.id}`
          }]
        }),
        [{
          text: `✅ ${doneButtonLabel}`,
          callback_data: `chk_done:${checklistNode.id}`
        }]
      ]
      
      if (messageId) {
        const result = await editMessageWithInlineKeyboard(
          bot.token_encrypted,
          chatId,
          messageId,
          content,
          inlineKeyboard
        )
        return { sentMessageId: messageId }
      } else {
        const result = await sendMessageWithInlineKeyboard(
          bot.token_encrypted,
          chatId,
          content,
          inlineKeyboard
        )
        sessionVariables._checklistMessageId = result.result?.message_id
        return { sentMessageId: result.result?.message_id || 0 }
      }
    }

    // Function to continue flow after a message (for send mode messages without buttons)
    const continueAfterMessage = async (messageNodeId: string): Promise<void> => {
      const nextNode = findNextNode(messageNodeId)
      if (!nextNode) {
        console.log('[telegram-webhook] No next node after message, flow ends here')
        return
      }
      
      console.log(`[telegram-webhook] Continuing flow after message to node: ${nextNode.id}`)
      
      const result = await traverseFlow(nextNode)
      
      if (result.delay) {
        const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
        const executeAt = new Date(Date.now() + delayMs)
        
        await supabase
          .from('delayed_messages')
          .insert({
            bot_id: botId,
            telegram_user_id: telegramUserId,
            chat_id: chatId,
            node_id: result.delay.nextNodeId,
            flow_id: flow.id,
            execute_at: executeAt.toISOString(),
            status: 'pending'
          })
        
        console.log(`[telegram-webhook] Scheduled delayed message for ${executeAt.toISOString()}`)
        currentNodeId = result.delay.nextNodeId
      } else if (result.messageNode) {
        currentNodeId = result.messageNode.id
        
        if (result.messageNode.type === 'checklist') {
          console.log('[telegram-webhook] Sending checklist node in continueAfterMessage')
          await sendChecklistNode(result.messageNode)
        } else {
          const { hasButtons, isInputMode } = await sendMessageNode(result.messageNode)
          
          if (!hasButtons && !isInputMode) {
            await continueAfterMessage(result.messageNode.id)
          }
        }
      }
    }

    // Calculate delay in milliseconds
    const calculateDelayMs = (duration: number, unit: string): number => {
      switch (unit) {
        case 'seconds': return duration * 1000
        case 'minutes': return duration * 60 * 1000
        case 'hours': return duration * 60 * 60 * 1000
        case 'days': return duration * 24 * 60 * 60 * 1000
        default: return duration * 1000
      }
    }

    // Handle button click with tag operations
    if (callbackData) {
      // Handle campaign navigation buttons (from campaign messages)
      if (callbackData.startsWith('campaign_nav:')) {
        const parts = callbackData.split(':')
        const campaignId = parts[1]
        const targetFlowId = parts[2]
        const targetNodeId = parts[3]
        const buttonLabel = parts.length > 4 ? decodeURIComponent(parts[4]) : undefined
        
        console.log('[telegram-webhook] Campaign navigation:', campaignId, targetFlowId, targetNodeId, buttonLabel)
        
        await answerCallbackQuery(bot.token_encrypted, update.callback_query!.id)
        
        // Log campaign button click event (unique per user per button per campaign)
        if (campaignId && buttonLabel) {
          try {
            const { data: existingClick } = await supabase
              .from('events')
              .select('id')
              .eq('campaign_id', campaignId)
              .eq('type', 'campaign_button_click')
              .eq('button_label', buttonLabel)
              .eq('telegram_user_id', userData.id)
              .limit(1)
            
            if (!existingClick || existingClick.length === 0) {
              await supabase
                .from('events')
                .insert({
                  bot_id: botId,
                  type: 'campaign_button_click',
                  campaign_id: campaignId,
                  button_label: buttonLabel,
                  telegram_user_id: userData.id,
                  payload: {
                    telegram_user_id: telegramUserId,
                    campaign_id: campaignId,
                    button_label: buttonLabel,
                  }
                })
              console.log(`[telegram-webhook] Logged campaign_button_click: campaign=${campaignId}, label="${buttonLabel}"`)
            } else {
              console.log(`[telegram-webhook] Duplicate campaign click ignored: campaign=${campaignId}, label="${buttonLabel}"`)
            }
          } catch (err) {
            console.error('[telegram-webhook] Error logging campaign button click:', err)
          }
        }
        
        // Navigate to the target node in the flow
        if (targetNodeId && targetNodeId !== 'start') {
          const targetNode = flowContent.nodes.find(n => n.id === targetNodeId)
          if (targetNode) {
            const result = await traverseFlow(targetNode)
            if (result.messageNode) {
              currentNodeId = result.messageNode.id
              if (result.messageNode.type === 'checklist') {
                await sendChecklistNode(result.messageNode)
              } else {
                await sendMessageNode(result.messageNode)
              }
            }
          }
        } else if (targetNodeId === 'start') {
          const startEdge = flowContent.edges.find(e => e.source === startNode.id)
          if (startEdge) {
            const firstNode = flowContent.nodes.find(n => n.id === startEdge.target)
            if (firstNode) {
              const result = await traverseFlow(firstNode)
              if (result.messageNode) {
                currentNodeId = result.messageNode.id
                await sendMessageNode(result.messageNode)
              }
            }
          }
        }
        
        // Save session and return
        await supabase
          .from('bot_sessions')
          .upsert({
            bot_id: botId,
            telegram_user_id: telegramUserId,
            current_node_id: currentNodeId,
            variables: sessionVariables,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'bot_id,telegram_user_id' })
        
        // Log general event for campaign navigation
        await supabase
          .from('events')
          .insert({
            bot_id: botId,
            type: 'campaign_navigation',
            flow_id: flow.id,
            campaign_id: campaignId || null,
            telegram_user_id: userData.id,
            payload: {
              telegram_user_id: telegramUserId,
              campaign_id: campaignId,
              target_node_id: targetNodeId,
              node_id: currentNodeId,
            }
          })
        
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      
      // Handle noop buttons (buttons without action)
      if (callbackData === 'noop') {
        await answerCallbackQuery(bot.token_encrypted, update.callback_query!.id)
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      
      // Handle checklist checkbox toggle
      if (callbackData.startsWith('chk:')) {
        const parts = callbackData.split(':')
        const nodeId = parts[1]
        const itemId = parts[2]
        
        console.log('[telegram-webhook] Checklist toggle:', nodeId, itemId)
        
        const checklistNode = flowContent.nodes.find(n => n.id === nodeId)
        if (checklistNode) {
          const items = checklistNode.data.checklistItems || []
          const item = items.find(i => i.id === itemId)
          if (item) {
            const draftKey = `_checklist_${nodeId}`
            let draft = (sessionVariables[draftKey] as string[]) || []
            
            if (draft.includes(item.value)) {
              draft = draft.filter(v => v !== item.value)
            } else {
              draft = [...draft, item.value]
            }
            
            sessionVariables[draftKey] = draft
            
            const messageId = sessionVariables._checklistMessageId as number
            if (messageId) {
              await sendChecklistNode(checklistNode, messageId)
            }
          }
        }
        
        await answerCallbackQuery(bot.token_encrypted, update.callback_query!.id)
        
        await supabase
          .from('bot_sessions')
          .upsert({
            bot_id: botId,
            telegram_user_id: telegramUserId,
            current_node_id: currentNodeId,
            variables: sessionVariables,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'bot_id,telegram_user_id' })
        
        return new Response(JSON.stringify({ ok: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      
      // Handle checklist Done button
      if (callbackData.startsWith('chk_done:')) {
        const nodeId = callbackData.split(':')[1]
        const checklistNode = flowContent.nodes.find(n => n.id === nodeId)
        
        if (checklistNode) {
          const items = checklistNode.data.checklistItems || []
          const draftKey = `_checklist_${nodeId}`
          const draft = (sessionVariables[draftKey] as string[]) || []
          const doneTargetNodeId = checklistNode.data.doneTargetNodeId
          
          // Sync tags: remove all linked tags, then add selected ones
          for (const item of items) {
            const normalizedTag = String(normalizeValue(item.linkedTag))
            userTags = userTags.filter(t => String(normalizeValue(t)) !== normalizedTag)
          }
          
          for (const item of items) {
            if (draft.includes(item.value)) {
              userTags.push(String(normalizeValue(item.linkedTag)))
            }
          }
          
          await supabase
            .from('telegram_users')
            .update({ tags: userTags })
            .eq('bot_id', botId)
            .eq('telegram_id', telegramUserId)
          
          delete sessionVariables[draftKey]
          delete sessionVariables._checklistMessageId
          delete sessionVariables._checklistNodeId
          
          await answerCallbackQuery(bot.token_encrypted, update.callback_query!.id, 'Saved!')
          
          if (doneTargetNodeId) {
            const targetNode = flowContent.nodes.find(n => n.id === doneTargetNodeId)
            if (targetNode) {
              const result = await traverseFlow(targetNode)
              if (result.messageNode) {
                currentNodeId = result.messageNode.id
                if (result.messageNode.type === 'checklist') {
                  await sendChecklistNode(result.messageNode)
                } else {
                  const { hasButtons, isInputMode } = await sendMessageNode(result.messageNode)
                  if (!hasButtons && !isInputMode) {
                    await continueAfterMessage(result.messageNode.id)
                  }
                }
              }
            }
          } else {
            currentNodeId = null
          }
          
          await supabase
            .from('bot_sessions')
            .upsert({
              bot_id: botId,
              telegram_user_id: telegramUserId,
              current_node_id: currentNodeId,
              variables: sessionVariables,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'bot_id,telegram_user_id' })
          
          return new Response(JSON.stringify({ ok: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          })
        }
      } else {
        // Parse callback data - format: nodeId|buttonId or just nodeId
        const [targetNodeId, buttonId] = callbackData.includes('|') 
          ? callbackData.split('|') 
          : [callbackData, null]

        console.log('[telegram-webhook] Inline button clicked, target:', targetNodeId, 'button:', buttonId)

        // IMPORTANT: Capture the SOURCE node ID BEFORE updating currentNodeId
        const sourceNodeId = currentNodeId

        // If we have button info, process tags and log button click
        if (buttonId && sourceNodeId) {
          const sourceNode = flowContent.nodes.find(n => n.id === sourceNodeId)
          if (sourceNode?.data.buttons) {
            const clickedButton = sourceNode.data.buttons.find(b => b.id === buttonId)
            if (clickedButton) {
              // Log button click event for scenario analytics (with SOURCE node, not target)
              await logButtonClickEvent(supabase, botId, flow.id, sourceNodeId, clickedButton.label, userData.id)

              if (clickedButton.addTags && clickedButton.addTags.length > 0) {
                const normalizedNewTags = clickedButton.addTags.map(t => String(normalizeValue(t)))
                const normalizedExistingTags = userTags.map(t => String(normalizeValue(t)))
                const tagsToAdd = normalizedNewTags.filter(t => !normalizedExistingTags.includes(t))
                userTags = [...userTags, ...tagsToAdd]
              }

              if (clickedButton.removeTags && clickedButton.removeTags.length > 0) {
                const normalizedRemoveTags = clickedButton.removeTags.map(t => String(normalizeValue(t)))
                userTags = userTags.filter(t => !normalizedRemoveTags.includes(String(normalizeValue(t))))
              }

              await supabase
                .from('telegram_users')
                .update({ tags: userTags })
                .eq('bot_id', botId)
                .eq('telegram_id', telegramUserId)
            }
          }
        }

        currentNodeId = targetNodeId
        await answerCallbackQuery(bot.token_encrypted, update.callback_query!.id)
      }
    }

    // Handle /start command - reset to start node
    if (messageText === '/start') {
      console.log('[telegram-webhook] Start command received, resetting session')
      currentNodeId = null
      
      const startEdge = flowContent.edges.find(e => e.source === startNode.id)
      if (startEdge) {
        const firstNode = flowContent.nodes.find(n => n.id === startEdge.target)
        if (firstNode) {
          const result = await traverseFlow(firstNode)
          
          if (result.delay) {
            const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
            const executeAt = new Date(Date.now() + delayMs)
            
            await supabase
              .from('delayed_messages')
              .insert({
                bot_id: botId,
                telegram_user_id: telegramUserId,
                chat_id: chatId,
                node_id: result.delay.nextNodeId,
                flow_id: flow.id,
                execute_at: executeAt.toISOString(),
                status: 'pending'
              })
            
            console.log(`[telegram-webhook] Scheduled delayed message for ${executeAt.toISOString()}`)
            currentNodeId = result.delay.nextNodeId
          } else if (result.messageNode) {
            currentNodeId = result.messageNode.id
            
            if (result.messageNode.type === 'checklist') {
              console.log('[telegram-webhook] Sending checklist node after /start')
              await sendChecklistNode(result.messageNode)
            } else {
              const { hasButtons, isInputMode } = await sendMessageNode(result.messageNode)
              
              if (!hasButtons && !isInputMode) {
                await continueAfterMessage(result.messageNode.id)
              }
            }
          }
        }
      }
    }
    // Handle keyboard button clicks (text messages matching buttons)
    else if (messageText && !callbackData) {
      const buttonMapping = sessionVariables._buttonMapping as Record<string, { targetNodeId?: string, buttonId: string, sourceNodeId?: string }> | undefined
      
      if (buttonMapping && buttonMapping[messageText]) {
        const mapped = buttonMapping[messageText]
        const sourceNodeId = mapped.sourceNodeId || currentNodeId
        
        // Log keyboard button click event for scenario analytics
        await logButtonClickEvent(supabase, botId, flow.id, sourceNodeId || '', messageText, userData.id)
        
        // Get current node to process tags (normalized)
        const prevNode = flowContent.nodes.find(n => n.id === sourceNodeId)
        if (prevNode?.data.buttons) {
          const clickedButton = prevNode.data.buttons.find(b => b.id === mapped.buttonId)
          if (clickedButton) {
            // Add new tags (normalized)
            if (clickedButton.addTags && clickedButton.addTags.length > 0) {
              const normalizedNewTags = clickedButton.addTags.map(t => String(normalizeValue(t)))
              const normalizedExistingTags = userTags.map(t => String(normalizeValue(t)))
              const tagsToAdd = normalizedNewTags.filter(t => !normalizedExistingTags.includes(t))
              userTags = [...userTags, ...tagsToAdd]
            }

            // Remove tags (normalized comparison)
            if (clickedButton.removeTags && clickedButton.removeTags.length > 0) {
              const normalizedRemoveTags = clickedButton.removeTags.map(t => String(normalizeValue(t)))
              userTags = userTags.filter(t => !normalizedRemoveTags.includes(String(normalizeValue(t))))
            }

            // Update user tags
            await supabase
              .from('telegram_users')
              .update({ tags: userTags })
              .eq('bot_id', botId)
              .eq('telegram_id', telegramUserId)

            console.log('[telegram-webhook] Updated user tags from keyboard:', userTags)
          }
        }

        if (mapped.targetNodeId) {
          const targetNode = flowContent.nodes.find(n => n.id === mapped.targetNodeId)
          
          if (targetNode) {
            const result = await traverseFlow(targetNode)
            
            if (result.delay) {
              const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
              const executeAt = new Date(Date.now() + delayMs)
              
              await supabase
                .from('delayed_messages')
                .insert({
                  bot_id: botId,
                  telegram_user_id: telegramUserId,
                  chat_id: chatId,
                  node_id: result.delay.nextNodeId,
                  flow_id: flow.id,
                  execute_at: executeAt.toISOString(),
                  status: 'pending'
                })
              
              currentNodeId = result.delay.nextNodeId
            } else if (result.messageNode) {
              currentNodeId = result.messageNode.id
              
              if (result.messageNode.type === 'checklist') {
                console.log('[telegram-webhook] Sending checklist node after button click')
                await sendChecklistNode(result.messageNode)
              } else {
                const { hasButtons, isInputMode } = await sendMessageNode(result.messageNode)
                
                if (!hasButtons && !isInputMode) {
                  await continueAfterMessage(result.messageNode.id)
                }
              }
            }
          }
        }
      } else {
        // User sent free text that doesn't match a button
        console.log(`[telegram-webhook] Free text input received: "${messageText}" (normalized: "${systemVars.input}")`)
        
        let inputHandled = false
        
        if (currentNodeId) {
          const currentNode = flowContent.nodes.find(n => n.id === currentNodeId)
          
          const isInputMode = currentNode?.data.messageMode === 'input'
          const hasNoButtons = !currentNode?.data.buttons || currentNode.data.buttons.length === 0
          
          if (currentNode && currentNode.type === 'message' && (isInputMode || hasNoButtons)) {
            inputHandled = true
            
            // Cancel any pending timeout fallback for this user
            await supabase
              .from('delayed_messages')
              .delete()
              .eq('bot_id', botId)
              .eq('telegram_user_id', telegramUserId)
              .eq('status', 'pending')
            
            const nextNode = findNextNode(currentNodeId)
            if (nextNode) {
              const result = await traverseFlow(nextNode)
              
              if (result.delay) {
                const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
                const executeAt = new Date(Date.now() + delayMs)
                
                await supabase
                  .from('delayed_messages')
                  .insert({
                    bot_id: botId,
                    telegram_user_id: telegramUserId,
                    chat_id: chatId,
                    node_id: result.delay.nextNodeId,
                    flow_id: flow.id,
                    execute_at: executeAt.toISOString(),
                    status: 'pending'
                  })
                
                currentNodeId = result.delay.nextNodeId
              } else if (result.messageNode) {
                currentNodeId = result.messageNode.id
                const { hasButtons, isInputMode: nextIsInputMode } = await sendMessageNode(result.messageNode)
                
                if (!hasButtons && !nextIsInputMode) {
                  await continueAfterMessage(result.messageNode.id)
                }
              }
            }
          }
        }
        
        // If input was NOT handled by any active scenario, trigger flow-level unknown input handler
        if (!inputHandled) {
          console.log('[telegram-webhook] Input not handled by scenario, checking flow handler')
          
          const unknownInputHandler = flow.unknown_input_handler as {
            enabled: boolean
            message: string
            buttons: Array<{ id: string; label: string; targetNodeId?: string }>
          } | null
          
          if (unknownInputHandler?.enabled && unknownInputHandler.message) {
            console.log('[telegram-webhook] Flow unknown input handler triggered')
            
            const fallbackMessage = replaceVariables(unknownInputHandler.message, userVars, systemVars)
            
            let replyMarkup: Record<string, unknown> | undefined
            const handlerButtons = unknownInputHandler.buttons || []
            
            if (handlerButtons.length > 0) {
              replyMarkup = {
                keyboard: handlerButtons.map(btn => [{ text: btn.label }]),
                resize_keyboard: true,
                one_time_keyboard: true
              }
              
              sessionVariables = {
                ...sessionVariables,
                _buttonMapping: handlerButtons.reduce((acc, btn) => {
                  acc[btn.label] = { targetNodeId: btn.targetNodeId, buttonId: btn.id }
                  return acc
                }, {} as Record<string, { targetNodeId?: string, buttonId: string }>),
                _unknownHandlerActive: true
              }
            }
            
            await sendMessage(bot.token_encrypted, chatId, fallbackMessage, [], replyMarkup)
          } else {
            console.log('[telegram-webhook] Flow unknown input handler not enabled, ignoring input')
          }
        }
      }
    }
    // Handle callback query (inline buttons) - also navigate to target
    else if (callbackData && currentNodeId) {
      const currentNode = flowContent.nodes.find(n => n.id === currentNodeId)
      
      if (currentNode) {
        const result = await traverseFlow(currentNode)
        
        if (result.delay) {
          const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
          const executeAt = new Date(Date.now() + delayMs)
          
          await supabase
            .from('delayed_messages')
            .insert({
              bot_id: botId,
              telegram_user_id: telegramUserId,
              chat_id: chatId,
              node_id: result.delay.nextNodeId,
              flow_id: flow.id,
              execute_at: executeAt.toISOString(),
              status: 'pending'
            })
          
          currentNodeId = result.delay.nextNodeId
        } else if (result.messageNode) {
          currentNodeId = result.messageNode.id
          
          if (result.messageNode.type === 'checklist') {
            console.log('[telegram-webhook] Sending checklist node after callback query')
            await sendChecklistNode(result.messageNode)
          } else {
            const { hasButtons, isInputMode } = await sendMessageNode(result.messageNode)
            
            if (!hasButtons && !isInputMode) {
              await continueAfterMessage(result.messageNode.id)
            }
          }
        }
      }
    }

    // Save session
    await supabase
      .from('bot_sessions')
      .upsert({
        bot_id: botId,
        telegram_user_id: telegramUserId,
        current_node_id: currentNodeId,
        variables: sessionVariables,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'bot_id,telegram_user_id' })

    // Log general event (non-button events like /start, messages, etc.)
    // Button clicks are already logged separately via logButtonClickEvent
    const eventType = messageText === '/start' ? 'bot_start' : callbackData ? 'callback' : 'message'
    
    await supabase
      .from('events')
      .insert({
        bot_id: botId,
        type: eventType,
        flow_id: flow.id,
        telegram_user_id: userData.id,
        payload: {
          telegram_user_id: telegramUserId,
          message: messageText,
          callback_data: callbackData,
          node_id: currentNodeId,
          flow_id: flow.id,
        }
      })

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[telegram-webhook] Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

async function sendMessage(
  botToken: string,
  chatId: number,
  text: string,
  buttons: Array<{ id: string; label: string; targetNodeId?: string }>,
  replyMarkup?: Record<string, unknown>
) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`
  
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML',
  }

  if (replyMarkup) {
    body.reply_markup = replyMarkup
  }

  console.log('[telegram-webhook] Sending message:', JSON.stringify(body))

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  console.log('[telegram-webhook] Send message result:', JSON.stringify(result))

  return result
}

// Send message with both inline keyboard and reply keyboard support
async function sendMessageWithButtons(
  botToken: string,
  chatId: number,
  text: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data?: string; url?: string }>>,
  replyMarkup?: Record<string, unknown>
) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`
  
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML',
  }

  if (inlineKeyboard && inlineKeyboard.length > 0) {
    body.reply_markup = { inline_keyboard: inlineKeyboard }
  } else if (replyMarkup) {
    body.reply_markup = replyMarkup
  }

  console.log('[telegram-webhook] Sending message with buttons:', JSON.stringify(body))

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  console.log('[telegram-webhook] Send message result:', JSON.stringify(result))

  return result
}

async function sendPhoto(
  botToken: string,
  chatId: number,
  photoUrl: string,
  caption: string,
  buttons: Array<{ id: string; label: string; targetNodeId?: string }>,
  replyMarkup?: Record<string, unknown>
) {
  const url = `https://api.telegram.org/bot${botToken}/sendPhoto`
  
  const body: Record<string, unknown> = {
    chat_id: chatId,
    photo: photoUrl,
    caption: caption,
    parse_mode: 'HTML',
  }

  if (replyMarkup) {
    body.reply_markup = replyMarkup
  }

  console.log('[telegram-webhook] Sending photo:', JSON.stringify(body))

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  console.log('[telegram-webhook] Send photo result:', JSON.stringify(result))

  return result
}

// Send photo with both inline keyboard and reply keyboard support
async function sendPhotoWithButtons(
  botToken: string,
  chatId: number,
  photoUrl: string,
  caption: string,
  inlineKeyboard?: Array<Array<{ text: string; callback_data?: string; url?: string }>>,
  replyMarkup?: Record<string, unknown>
) {
  const url = `https://api.telegram.org/bot${botToken}/sendPhoto`
  
  const body: Record<string, unknown> = {
    chat_id: chatId,
    photo: photoUrl,
    caption: caption,
    parse_mode: 'HTML',
  }

  if (inlineKeyboard && inlineKeyboard.length > 0) {
    body.reply_markup = { inline_keyboard: inlineKeyboard }
  } else if (replyMarkup) {
    body.reply_markup = replyMarkup
  }

  console.log('[telegram-webhook] Sending photo with buttons:', JSON.stringify(body))

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  const result = await response.json()
  console.log('[telegram-webhook] Send photo result:', JSON.stringify(result))

  return result
}

async function answerCallbackQuery(botToken: string, callbackQueryId: string, text?: string, showAlert = false) {
  const url = `https://api.telegram.org/bot${botToken}/answerCallbackQuery`
  
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      callback_query_id: callbackQueryId, 
      text,
      show_alert: showAlert 
    }),
  })
}

async function sendMessageWithInlineKeyboard(
  botToken: string,
  chatId: number,
  text: string,
  inlineKeyboard: Array<Array<{ text: string; callback_data: string }>>
) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`
  
  const body = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: inlineKeyboard }
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  return await response.json()
}

async function editMessageWithInlineKeyboard(
  botToken: string,
  chatId: number,
  messageId: number,
  text: string,
  inlineKeyboard: Array<Array<{ text: string; callback_data: string }>>
) {
  const url = `https://api.telegram.org/bot${botToken}/editMessageText`
  
  const body = {
    chat_id: chatId,
    message_id: messageId,
    text: text,
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard: inlineKeyboard }
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  return await response.json()
}