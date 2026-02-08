import { env } from '../config/env';
import { query } from '../config/database';
import { generateId } from '../utils/helpers';
import { logger } from '../utils/logger';

export class AIService {
  private anthropic: any = null;

  private getClient() {
    if (!this.anthropic && env.anthropic.apiKey) {
      const Anthropic = require('@anthropic-ai/sdk');
      this.anthropic = new Anthropic({ apiKey: env.anthropic.apiKey });
    }
    return this.anthropic;
  }

  async generatePredictions(category: string, count: number = 3): Promise<any[]> {
    const client = this.getClient();
    if (!client) {
      logger.warn('Anthropic API not configured, using fallback predictions');
      return this.getFallbackPredictions(category, count);
    }

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: `Generate ${count} engaging prediction questions for a social prediction platform.
Category: ${category}
Context: Platform is popular in Namibia, Africa.

Each prediction should:
- Be a clear yes/no or multiple choice question about future events
- Be engaging and debatable
- Have a clear resolution date within 1-30 days
- Be appropriate for a general audience

Respond in JSON format:
[
  {
    "question": "...",
    "options": ["Option A", "Option B"],
    "endsInDays": 7,
    "category": "${category}"
  }
]

Only respond with the JSON array, no other text.`,
          },
        ],
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const predictions = JSON.parse(text);
      return predictions;
    } catch (error) {
      logger.error('AI prediction generation failed', error);
      return this.getFallbackPredictions(category, count);
    }
  }

  async moderateContent(content: string): Promise<{ safe: boolean; reason?: string }> {
    const client = this.getClient();
    if (!client) {
      return { safe: true };
    }

    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 200,
        messages: [
          {
            role: 'user',
            content: `Is the following user-generated content appropriate for a social prediction platform? Content should not contain hate speech, explicit content, personal attacks, or misinformation.

Content: "${content}"

Respond in JSON: {"safe": true/false, "reason": "..." }
Only respond with JSON.`,
          },
        ],
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '{"safe": true}';
      return JSON.parse(text);
    } catch (error) {
      logger.error('Content moderation failed', error);
      return { safe: true }; // Fail open in case of API issues
    }
  }

  private getFallbackPredictions(category: string, count: number): any[] {
    const fallbacks: Record<string, any[]> = {
      Sports: [
        { question: 'Will the national team win their next match?', options: ['Yes', 'No'], endsInDays: 7, category: 'Sports' },
        { question: 'Will the current league leader maintain top position this week?', options: ['Yes', 'No'], endsInDays: 7, category: 'Sports' },
        { question: 'Will there be more than 3 goals in the next derby match?', options: ['Yes', 'No'], endsInDays: 14, category: 'Sports' },
      ],
      Politics: [
        { question: 'Will the government announce new economic reforms this month?', options: ['Yes', 'No'], endsInDays: 30, category: 'Politics' },
        { question: 'Will voter turnout exceed 60% in the next election?', options: ['Yes', 'No'], endsInDays: 30, category: 'Politics' },
      ],
      Entertainment: [
        { question: 'Will the latest local movie release exceed 100k views in its first week?', options: ['Yes', 'No'], endsInDays: 7, category: 'Entertainment' },
        { question: 'Will a local artist top the music charts this week?', options: ['Yes', 'No'], endsInDays: 7, category: 'Entertainment' },
      ],
      General: [
        { question: 'Will temperatures exceed 35°C in Windhoek this week?', options: ['Yes', 'No'], endsInDays: 7, category: 'General' },
        { question: 'Will fuel prices change this month?', options: ['Increase', 'Decrease', 'Stay same'], endsInDays: 30, category: 'General' },
      ],
    };

    const categoryPredictions = fallbacks[category] || fallbacks['General'];
    return categoryPredictions.slice(0, count);
  }

  // Generate daily AI predictions (called by cron)
  async generateDailyPredictions(): Promise<number> {
    const categories = ['Sports', 'Politics', 'Entertainment', 'General', 'Technology'];
    let total = 0;

    for (const category of categories) {
      try {
        const predictions = await this.generatePredictions(category, 2);

        for (const pred of predictions) {
          const predId = generateId();
          const endsAt = new Date();
          endsAt.setDate(endsAt.getDate() + (pred.endsInDays || 7));

          await query(
            `INSERT INTO predictions (id, creator_id, question, category, type, dispute_method, ends_at, ai_generated)
             VALUES ($1, (SELECT id FROM users ORDER BY created_at ASC LIMIT 1), $2, $3, 'public', 'automatic', $4, true)`,
            [predId, pred.question, pred.category || category, endsAt]
          );

          // Create options
          for (let i = 0; i < pred.options.length; i++) {
            await query(
              'INSERT INTO prediction_options (id, prediction_id, text, display_order) VALUES ($1, $2, $3, $4)',
              [generateId(), predId, pred.options[i], i]
            );
          }

          total++;
        }
      } catch (error) {
        logger.error(`Failed to generate AI predictions for ${category}`, error);
      }
    }

    return total;
  }
}

export const aiService = new AIService();
