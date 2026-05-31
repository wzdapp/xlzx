import cloudbase from "@cloudbase/js-sdk";
import type { Db } from "@cloudbase/js-sdk";

export const ENV_ID = import.meta.env.VITE_ENV_ID || "workzs-2g4yygi69cd62f28";
export const isValidEnvId = Boolean(ENV_ID && ENV_ID !== "your-env-id");

const PUBLISHABLE_KEY = import.meta.env.VITE_PUBLISHABLE_KEY || "";

let appInstance: ReturnType<typeof cloudbase.init> | null = null;

export function getApp() {
  if (!appInstance) {
    appInstance = cloudbase.init({
      env: ENV_ID,
      timeout: 15000,
      accessKey: PUBLISHABLE_KEY,
      auth: { detectSessionInUrl: true },
    });
  }
  return appInstance;
}

export function getAuth() {
  return getApp().auth;
}

export function getDb() {
  return getApp().database() as Db;
}

export const checkEnvironment = () => {
  if (!isValidEnvId) {
    console.error("❌ 云开发环境ID未配置");
    return false;
  }
  return true;
};

export const checkLogin = async () => {
  if (!checkEnvironment()) throw new Error("环境ID未配置");
  const auth = getAuth();
  const { data, error } = await auth.getSession();
  if (error) return { isLoggedIn: false, session: null, user: null };
  if (data.session && !data.session.user?.is_anonymous) {
    return { isLoggedIn: true, session: data.session, user: data.session.user };
  }
  return { isLoggedIn: false, session: null, user: null };
};

export const login = async (username: string, password: string) => {
  const auth = getAuth();
  const { data, error } = await auth.signInWithPassword({ username, password });
  if (error) throw new Error(error.message);
  return data;
};

export const signUp = async (username: string, password: string) => {
  const auth = getAuth();
  const { data, error } = await auth.signUp({ username, password });
  if (error) throw new Error(error.message);
  return data;
};

export const logout = async () => {
  const auth = getAuth();
  const { error } = await auth.signOut();
  if (error) throw error;
  return { success: true };
};

export default { getApp, getAuth, getDb, checkLogin, login, signUp, logout, checkEnvironment, isValidEnvId };
