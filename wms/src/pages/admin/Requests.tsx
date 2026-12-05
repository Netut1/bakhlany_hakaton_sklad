import React, { useEffect, useState } from "react";
import { getToken } from "../../host/auth";
import "./admin-pages.css";

type Props = { token?: string; apiUrl?: string };
type User = { id: number | string; username?: string; login?: string; full_name?: string; role?: string; role_code?: string; is_active?: boolean };
type RequestItem = {
  id: number | string;
  username?: string;
  author_login?: string;
  author_name?: string;
  user_id?: number;
  type?: string;
  subject?: string;
  message?: string;
  body?: string;
  status?: string;
  created_at?: string;
};

export default function Requests({ token, apiUrl = "http://127.0.0.1:8080" }: Props) {
  const authToken = token || getToken() || "";
  const [users, setUsers] = useState<User[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [newUser, setNewUser] = useState({ login: "", full_name: "", password: "", role_code: "operator" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function api(path: string, init: RequestInit = {}) {
    const response = await fetch(`${apiUrl}${path}`, {
      ...init,
      headers: {
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || data.error || `HTTP ${response.status}`);
    if (data?.ok === false) throw new Error(data.error || "Запрос не выполнен");
    return data;
  }

  async function load() {
    setLoading(true); setError("");
    try {
      const [userData, requestData] = await Promise.all([
        api("/admin/users"),
        api("/requests"),
      ]);
      setUsers(Array.isArray(userData) ? userData : userData.data || []);
      setRequests(Array.isArray(requestData) ? requestData : requestData.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить данные");
    } finally { setLoading(false); }
  }

  useEffect(() => { if (authToken) void load(); }, [authToken, apiUrl]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(""); setNotice("");
    try {
      await api("/admin/users", { method: "POST", body: JSON.stringify(newUser) });
      setNewUser({ login: "", full_name: "", password: "", role_code: "operator" });
      setNotice("Пользователь создан.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось создать пользователя");
      setLoading(false);
    }
  }

  async function changeUser(user: User, patch: Record<string, unknown>) {
    setLoading(true); setError(""); setNotice("");
    try {
      await api(`/admin/users/${encodeURIComponent(String(user.id))}`, { method: "PATCH", body: JSON.stringify(patch) });
      setNotice("Данные пользователя обновлены.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось обновить пользователя");
      setLoading(false);
    }
  }

  async function resetPassword(user: User) {
    const password = window.prompt(`Введите новый пароль для ${user.login || user.username || user.id}`);
    if (!password) return;
    setLoading(true); setError(""); setNotice("");
    try {
      await api(`/admin/users/${encodeURIComponent(String(user.id))}/reset-password`, {
        method: "POST", body: JSON.stringify({ new_password: password }),
      });
      setNotice("Пароль сброшен.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сбросить пароль");
    } finally { setLoading(false); }
  }

  async function updateRequest(item: RequestItem, status: string) {
    setLoading(true); setError(""); setNotice("");
    try {
      await api(`/requests/${item.id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ status, admin_comment: status === "approved" ? "Одобрено администратором" : "Отклонено администратором" }),
      });
      setNotice("Статус обращения обновлён.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось обновить обращение");
      setLoading(false);
    }
  }

  return <main className="admin-page">
    <header className="admin-page__header"><div><span className="admin-page__eyebrow">WMS / ADMIN</span><h1>Пользователи и обращения</h1>
      <p>Управление аккаунтами, ролями и заявками пользователей.</p></div><button onClick={() => void load()} disabled={loading}>Обновить</button></header>
    {error && <div className="admin-alert admin-alert--error">{error}</div>}
    {notice && <div className="admin-alert admin-alert--success">{notice}</div>}
    {loading && <p className="admin-muted">Загрузка…</p>}

    <section className="admin-card">
      <h2>Создать пользователя</h2>
      <form className="admin-form-grid" onSubmit={createUser}>
        <label>Логин<input required value={newUser.login} onChange={e => setNewUser({...newUser, login:e.target.value})}/></label>
        <label>ФИО<input required value={newUser.full_name} onChange={e => setNewUser({...newUser, full_name:e.target.value})}/></label>
        <label>Пароль<input required minLength={6} type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password:e.target.value})}/></label>
        <label>Роль<select value={newUser.role_code} onChange={e => setNewUser({...newUser, role_code:e.target.value})}>
          <option value="operator">Оператор</option><option value="storekeeper">Кладовщик</option><option value="admin">Администратор</option>
        </select></label>
        <button className="admin-button--primary" disabled={loading}>Добавить</button>
      </form>
    </section>

    <section className="admin-card">
      <h2>Пользователи ({users.length})</h2>
      <div className="admin-table-wrap"><table><thead><tr><th>ФИО</th><th>Логин</th><th>Роль</th><th>Статус</th><th>Действия</th></tr></thead>
        <tbody>{users.map(user => <tr key={user.id}>
          <td>{user.full_name || "—"}</td><td>{user.login || user.username || "—"}</td>
          <td><select value={user.role_code || user.role || "operator"} onChange={e => void changeUser(user, { role_code:e.target.value })}>
            <option value="admin">Администратор</option><option value="operator">Оператор</option><option value="storekeeper">Кладовщик</option>
          </select></td>
          <td>{user.is_active === false ? "Отключён" : "Активен"}</td>
          <td className="admin-actions"><button onClick={() => void changeUser(user, { is_active: user.is_active === false })}>{user.is_active === false ? "Включить" : "Отключить"}</button><button onClick={() => void resetPassword(user)}>Сбросить пароль</button></td>
        </tr>)}
        {!users.length && <tr><td colSpan={5} className="admin-empty">Пользователей пока нет.</td></tr>}</tbody>
      </table></div>
    </section>

    <section className="admin-card">
      <h2>Обращения пользователей ({requests.length})</h2>
      <div className="admin-table-wrap"><table><thead><tr><th>№</th><th>Пользователь</th><th>Тема</th><th>Сообщение</th><th>Дата</th><th>Статус</th><th>Решение</th></tr></thead>
        <tbody>{requests.map(item => <tr key={item.id}>
          <td>{item.id}</td>
          <td>{item.author_login || item.author_name || item.username || item.user_id || "—"}</td>
          <td>{item.subject || item.type || "—"}</td>
          <td>{item.body || item.message || "—"}</td>
          <td>{item.created_at ? new Date(item.created_at).toLocaleString() : "—"}</td>
          <td>{item.status || "—"}</td>
          <td>
            <select value={item.status || "new"} onChange={e => void updateRequest(item, e.target.value)}>
              <option value="new">Новая</option>
              <option value="approved">Одобрена</option>
              <option value="rejected">Отклонена</option>
            </select>
          </td>
        </tr>)}
        {!requests.length && <tr><td colSpan={7} className="admin-empty">Обращений пока нет.</td></tr>}</tbody>
      </table></div>
    </section>
    <aside className="admin-info">Роли admin, operator и storekeeper выводятся из существующей модели backend.</aside>
  </main>;
}
