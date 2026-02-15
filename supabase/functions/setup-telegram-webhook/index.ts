import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { botId } = await req.json()

    if (!botId) {
      return new Response(JSON.stringify({ error: 'Bot ID is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log(`[setup-telegram-webhook] Setting up for bot: ${botId}`)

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
      console.error('[setup-telegram-webhook] Bot not found:', botError)
      return new Response(JSON.stringify({ error: 'Bot not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const botToken = bot.token_encrypted
    if (!botToken) {
      return new Response(JSON.stringify({ error: 'Bot token not configured' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Standard webhook setup flow
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const webhookUrl = `${supabaseUrl}/functions/v1/telegram-webhook/${botId}`

    console.log(`[setup-telegram-webhook] Webhook URL: ${webhookUrl}`)

    // Set webhook with Telegram
    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${botToken}/setWebhook`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ['message', 'callback_query'],
        }),
      }
    )

    const telegramResult = await telegramResponse.json()
    console.log('[setup-telegram-webhook] Telegram response:', JSON.stringify(telegramResult))

    if (!telegramResult.ok) {
      return new Response(JSON.stringify({ 
        error: 'Failed to set webhook', 
        details: telegramResult 
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Update bot with webhook URL
    const { error: updateError } = await supabase
      .from('bots')
      .update({ 
        webhook_url: webhookUrl,
        status: 'active'
      })
      .eq('id', botId)

    if (updateError) {
      console.error('[setup-telegram-webhook] Failed to update bot:', updateError)
    }

    return new Response(JSON.stringify({ 
      success: true, 
      webhook_url: webhookUrl,
      telegram_response: telegramResult 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('[setup-telegram-webhook] Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})