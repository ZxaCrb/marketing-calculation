import { Loader2, Shield, User } from 'lucide-react';

export function LoginScreen({ value, loading, error, onChange, onSubmit }) {
  return (
    <main className="login-screen">
      <form className="login-panel" onSubmit={onSubmit}>
        <div className="login-title">
          <Shield size={22} />
          <h1>营销助手</h1>
        </div>
        <label>
          <span>测试 LDAP 账号名</span>
          <input
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="例如 LIUJUNWEI19"
          />
        </label>
        {error && <p className="login-error">{error}</p>}
        <button type="submit" disabled={loading || !value.trim()}>
          {loading ? <Loader2 size={16} className="spin" /> : <User size={16} />}
          <span>进入测试</span>
        </button>
      </form>
    </main>
  );
}
