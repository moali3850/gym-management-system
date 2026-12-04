
import { useState } from 'react';
import { toast } from 'react-toastify';
import { Bot, Send, Trash2, User, Sparkles } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext.jsx';
import { AIAPI } from '../../services/ai.js';
import { PageHeader } from '../../components/common/Misc.jsx';
import Button from '../../components/common/Button.jsx';

export default function AIAssistantPage() {
  const { t, isRtl } = useI18n();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async (ev) => {
    ev.preventDefault();

    const message = input.trim();
    if (!message || loading) return;

    const history = messages.map(({ role, content }) => ({
      role,
      content,
    }));

    setMessages((current) => [
      ...current,
      { role: 'user', content: message },
    ]);
    setInput('');
    setLoading(true);

    try {
      const response = await AIAPI.chat(message, history);

      const reply = response.reply || response.message;

      if (!reply) {
        throw new Error('Empty AI response');
      }

      setMessages((current) => [
        ...current,
        { role: 'assistant', content: reply },
      ]);
    } catch (error) {
      toast.error(t('ai.error'));
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setInput('');
  };

  return (
    <>
      <PageHeader
        title={t('ai.title')}
        subtitle={t('ai.subtitle')}
        actions={
          <Button
            variant="secondary"
            icon={Trash2}
            onClick={clearChat}
            disabled={!messages.length || loading}
          >
            {t('ai.clear')}
          </Button>
        }
      />

      <div className="card flex h-[calc(100vh-230px)] min-h-[400px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {!messages.length && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 rounded-2xl bg-brand/10 p-4 text-brand">
                <Sparkles size={32} />
              </div>
              <h2 className="text-lg font-semibold">
                {t('ai.welcome')}
              </h2>
              <p className="mt-2 max-w-md text-sm text-muted">
                {t('ai.subtitle')}
              </p>
            </div>
          )}

          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex items-start gap-3 ${
                message.role === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              <div className={`rounded-xl p-2 ${
                message.role === 'user'
                  ? 'bg-brand/10 text-brand'
                  : 'bg-panel text-muted'
              }`}>
                {message.role === 'user' ? <User size={20} /> : <Bot size={20} />}
              </div>

              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap ${
                message.role === 'user'
                  ? 'bg-brand text-black'
                  : 'bg-panel border border-line'
              }`}>
                {message.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-sm text-muted">
              <Bot size={20} />
              <span>{t('ai.thinking')}</span>
            </div>
          )}
        </div>

        <form
          onSubmit={sendMessage}
          className="flex items-center gap-2 border-t border-line p-3"
          dir={isRtl ? 'rtl' : 'ltr'}
        >
          <input
            value={input}
            onChange={(ev) => setInput(ev.target.value)}
            placeholder={t('ai.placeholder')}
            disabled={loading}
            className="input min-w-0 flex-1"
          />

          <Button
            type="submit"
            icon={Send}
            disabled={!input.trim() || loading}
          >
            {t('ai.send')}
          </Button>
        </form>
      </div>
    </>
  );
}
