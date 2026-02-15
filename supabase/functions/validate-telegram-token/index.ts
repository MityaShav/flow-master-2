import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface TelegramBotInfo {
  ok: boolean
  result?: {
    id: number
    is_bot: boolean
    first_name: string
    username: string
    can_join_groups: boolean
    can_read_all_group_messages: boolean
    supports_inline_queries: boolean
  }
  description?: string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { token } = await req.json()

    if (!token || typeof token !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Token is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Validate token format (should be like: 123456789:ABCdefGHIjklMNOpqrsTUVwxyz)
    const tokenRegex = /^\d+:[A-Za-z0-9_-]{35}$/
    if (!tokenRegex.test(token)) {
      return new Response(
        JSON.stringify({ error: 'Invalid token format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Call Telegram API to validate token and get bot info
    const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/getMe`)
    const botInfo: TelegramBotInfo = await telegramResponse.json()

    if (!botInfo.ok) {
      console.log('Telegram API error:', botInfo.description)
      return new Response(
        JSON.stringify({ error: botInfo.description || 'Invalid bot token' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log('Bot validated successfully:', botInfo.result?.username)

    return new Response(
      JSON.stringify({
        valid: true,
        bot: {
          id: botInfo.result?.id,
          username: botInfo.result?.username,
          firstName: botInfo.result?.first_name,
          canJoinGroups: botInfo.result?.can_join_groups,
          canReadAllGroupMessages: botInfo.result?.can_read_all_group_messages,
          supportsInlineQueries: botInfo.result?.supports_inline_queries,
        }
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error validating token:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to validate token' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
