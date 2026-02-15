import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
    }>
    conditionType?: string
    conditionValue?: string
    variableName?: string
    actionType?: string
    variableValue?: string
    incrementBy?: number
    tagName?: string
    duration?: number
    unit?: string
    url?: string
    body?: string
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

// Normalize string to lowercase for consistent data handling
function normalizeValue(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.toLowerCase().trim()
  }
  return value
}

// Replace variables in text with actual values
function replaceVariables(
  text: string, 
  userVars: Record<string, unknown>,
  systemVars: Record<string, unknown>
): string {
  let result = text
  
  for (const [key, value] of Object.entries(systemVars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value))
  }
  
  for (const [key, value] of Object.entries(userVars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value))
  }
  
  return result
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    console.log('[process-delayed-messages] Starting processing...')

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Get all pending delayed messages that are due
    const now = new Date().toISOString()
    const { data: delayedMessages, error: fetchError } = await supabase
      .from('delayed_messages')
      .select('*')
      .eq('status', 'pending')
      .lte('execute_at', now)
      .order('execute_at', { ascending: true })
      .limit(50)

    if (fetchError) {
      console.error('[process-delayed-messages] Error fetching messages:', fetchError)
      throw fetchError
    }

    console.log(`[process-delayed-messages] Found ${delayedMessages?.length || 0} pending messages`)

    if (!delayedMessages || delayedMessages.length === 0) {
      return new Response(JSON.stringify({ ok: true, processed: 0 }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let processedCount = 0

    for (const delayedMsg of delayedMessages) {
      try {
        console.log(`[process-delayed-messages] Processing message ${delayedMsg.id} for user ${delayedMsg.telegram_user_id}`)

        // Mark as processing to prevent duplicate processing
        await supabase
          .from('delayed_messages')
          .update({ status: 'processing' })
          .eq('id', delayedMsg.id)

        // Get bot data
        const { data: bot } = await supabase
          .from('bots')
          .select('*')
          .eq('id', delayedMsg.bot_id)
          .single()

        if (!bot || bot.status !== 'active') {
          console.log(`[process-delayed-messages] Bot ${delayedMsg.bot_id} not found or inactive`)
          await supabase
            .from('delayed_messages')
            .update({ status: 'failed' })
            .eq('id', delayedMsg.id)
          continue
        }

        // Get flow
        const { data: flow } = await supabase
          .from('flows')
          .select('*')
          .eq('id', delayedMsg.flow_id)
          .single()

        if (!flow) {
          console.log(`[process-delayed-messages] Flow ${delayedMsg.flow_id} not found`)
          await supabase
            .from('delayed_messages')
            .update({ status: 'failed' })
            .eq('id', delayedMsg.id)
          continue
        }

        const flowContent = flow.content as FlowContent

        // Get user data
        const { data: userData } = await supabase
          .from('telegram_users')
          .select('*')
          .eq('bot_id', delayedMsg.bot_id)
          .eq('telegram_id', delayedMsg.telegram_user_id)
          .single()

        const userTags: string[] = userData?.tags || []
        let userVars = (userData?.custom_vars || {}) as Record<string, unknown>

        const systemVars: Record<string, unknown> = {
          user_id: delayedMsg.telegram_user_id,
          username: userData?.username || '',
          first_name: userData?.first_name || '',
          last_name: userData?.last_name || '',
          input: '',
          raw_input: '',
        }

        // Find the node to process
        const node = flowContent.nodes.find(n => n.id === delayedMsg.node_id)
        if (!node) {
          console.log(`[process-delayed-messages] Node ${delayedMsg.node_id} not found`)
          await supabase
            .from('delayed_messages')
            .update({ status: 'failed' })
            .eq('id', delayedMsg.id)
          continue
        }

        // Helper to find next node
        const findNextNode = (sourceNodeId: string, sourceHandle?: string): FlowNode | null => {
          const edge = flowContent.edges.find(e => {
            if (e.source !== sourceNodeId) return false
            if (sourceHandle && e.sourceHandle !== sourceHandle) return false
            if (!sourceHandle && e.sourceHandle) return false
            return true
          })
          if (!edge) {
            const fallbackEdge = flowContent.edges.find(e => e.source === sourceNodeId)
            if (!fallbackEdge) return null
            return flowContent.nodes.find(n => n.id === fallbackEdge.target) || null
          }
          return flowContent.nodes.find(n => n.id === edge.target) || null
        }

        // Process node and continue flow
        const processAndSend = async (currentNode: FlowNode): Promise<{ nodeId: string | null, delay?: { duration: number, unit: string, nextNodeId: string } }> => {
          let node: FlowNode | null = currentNode
          let iterations = 0

          while (node && iterations < 50) {
            iterations++

            if (node.type === 'message') {
              // Send the message
              const content = replaceVariables(node.data.content || '', userVars, systemVars)
              const imageUrl = node.data.imageUrl
              const buttons = node.data.buttons || []

              let replyMarkup: Record<string, unknown> | undefined
              if (buttons.length > 0) {
                replyMarkup = {
                  keyboard: buttons.map(btn => [{ text: btn.label }]),
                  resize_keyboard: true,
                  one_time_keyboard: true
                }
              } else {
                replyMarkup = { remove_keyboard: true }
              }

              if (imageUrl) {
                await sendPhoto(bot.token_encrypted, delayedMsg.chat_id, imageUrl, content, replyMarkup)
              } else {
                await sendMessage(bot.token_encrypted, delayedMsg.chat_id, content, replyMarkup)
              }

              // If no buttons, continue to next node
              if (buttons.length === 0) {
                const nextNode = findNextNode(node.id)
                if (nextNode) {
                  node = nextNode
                  continue
                }
              }

              return { nodeId: node.id }
            }

            if (node.type === 'condition') {
              const conditionType = node.data.conditionType || 'has_tag'
              const conditionValue = String(normalizeValue(node.data.conditionValue || ''))
              const variableName = node.data.variableName || ''

              let conditionResult = false
              if (conditionType === 'has_tag') {
                const normalizedTags = userTags.map(t => String(normalizeValue(t)))
                conditionResult = normalizedTags.includes(conditionValue)
              } else if (conditionType === 'variable_equals') {
                const userValue = String(normalizeValue(userVars[variableName]))
                conditionResult = userValue === conditionValue
              }

              const handleId = conditionResult ? 'yes' : 'no'
              node = findNextNode(node.id, handleId)
              continue
            }

            if (node.type === 'action') {
              const actionType = node.data.actionType || 'set_variable'
              const variableName = node.data.variableName || ''
              const rawValue = node.data.variableValue || ''
              const incrementBy = node.data.incrementBy || 1
              const rawTagName = node.data.tagName || ''

              const valueWithVars = replaceVariables(rawValue, userVars, systemVars)
              const tagWithVars = replaceVariables(rawTagName, userVars, systemVars)
              const normalizedValue = String(normalizeValue(valueWithVars))
              const normalizedTag = String(normalizeValue(tagWithVars))

              let updatedTags = [...userTags]

              switch (actionType) {
                case 'set_variable':
                  if (variableName) userVars[variableName] = normalizedValue
                  break
                case 'increment_variable':
                  if (variableName) userVars[variableName] = (Number(userVars[variableName]) || 0) + incrementBy
                  break
                case 'add_tag':
                  if (normalizedTag && !updatedTags.map(t => String(normalizeValue(t))).includes(normalizedTag)) {
                    updatedTags.push(normalizedTag)
                  }
                  break
                case 'remove_tag':
                  updatedTags = updatedTags.filter(t => String(normalizeValue(t)) !== normalizedTag)
                  break
              }

              await supabase
                .from('telegram_users')
                .update({ tags: updatedTags, custom_vars: userVars })
                .eq('bot_id', delayedMsg.bot_id)
                .eq('telegram_id', delayedMsg.telegram_user_id)

              node = findNextNode(node.id)
              continue
            }

            if (node.type === 'delay') {
              const duration = node.data.duration || 1
              const unit = node.data.unit || 'seconds'
              const nextNode = findNextNode(node.id)
              if (nextNode) {
                return { nodeId: null, delay: { duration, unit, nextNodeId: nextNode.id } }
              }
              return { nodeId: null }
            }

            if (node.type === 'webhook') {
              const webhookUrl = node.data.url
              const bodyTemplate = node.data.body || '{}'
              if (webhookUrl) {
                try {
                  const body = replaceVariables(bodyTemplate, userVars, systemVars)
                  await fetch(webhookUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body
                  })
                } catch (e) {
                  console.error('[process-delayed-messages] Webhook error:', e)
                }
              }
              node = findNextNode(node.id)
              continue
            }

            node = findNextNode(node.id)
          }

          return { nodeId: null }
        }

        const result = await processAndSend(node)

        // Update session
        if (result.nodeId) {
          await supabase
            .from('bot_sessions')
            .upsert({
              bot_id: delayedMsg.bot_id,
              telegram_user_id: delayedMsg.telegram_user_id,
              current_node_id: result.nodeId,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'bot_id,telegram_user_id' })
        }

        // Schedule next delay if needed
        if (result.delay) {
          const delayMs = calculateDelayMs(result.delay.duration, result.delay.unit)
          const executeAt = new Date(Date.now() + delayMs)

          await supabase
            .from('delayed_messages')
            .insert({
              bot_id: delayedMsg.bot_id,
              telegram_user_id: delayedMsg.telegram_user_id,
              chat_id: delayedMsg.chat_id,
              node_id: result.delay.nextNodeId,
              flow_id: delayedMsg.flow_id,
              execute_at: executeAt.toISOString(),
              status: 'pending'
            })
        }

        // Mark as completed
        await supabase
          .from('delayed_messages')
          .update({ status: 'completed' })
          .eq('id', delayedMsg.id)

        processedCount++
      } catch (err) {
        console.error(`[process-delayed-messages] Error processing message ${delayedMsg.id}:`, err)
        await supabase
          .from('delayed_messages')
          .update({ status: 'failed' })
          .eq('id', delayedMsg.id)
      }
    }

    console.log(`[process-delayed-messages] Processed ${processedCount} messages`)

    return new Response(JSON.stringify({ ok: true, processed: processedCount }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[process-delayed-messages] Error:', error)
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

function calculateDelayMs(duration: number, unit: string): number {
  switch (unit) {
    case 'seconds': return duration * 1000
    case 'minutes': return duration * 60 * 1000
    case 'hours': return duration * 60 * 60 * 1000
    case 'days': return duration * 24 * 60 * 60 * 1000
    default: return duration * 1000
  }
}

async function sendMessage(botToken: string, chatId: number, text: string, replyMarkup?: Record<string, unknown>) {
  const url = `https://api.telegram.org/bot${botToken}/sendMessage`
  const body: Record<string, unknown> = { chat_id: chatId, text, parse_mode: 'HTML' }
  if (replyMarkup) body.reply_markup = replyMarkup

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return response.json()
}

async function sendPhoto(botToken: string, chatId: number, photoUrl: string, caption: string, replyMarkup?: Record<string, unknown>) {
  const url = `https://api.telegram.org/bot${botToken}/sendPhoto`
  const body: Record<string, unknown> = { chat_id: chatId, photo: photoUrl, caption, parse_mode: 'HTML' }
  if (replyMarkup) body.reply_markup = replyMarkup

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return response.json()
}
