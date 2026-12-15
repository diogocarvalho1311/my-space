import type {CapacitorConfig} from '@capacitor/cli';
/** The signed shell opens only the personal HTTPS platform; account data stays on its authenticated server. */
const config:CapacitorConfig={
  appId:'dev.myspacedc.app',appName:'my space!',webDir:'www',
  server:{url:'https://myspacedc.pages.dev/agenda',cleartext:false,errorPath:'offline.html'},
  android:{backgroundColor:'#dceeff',allowMixedContent:false,webContentsDebuggingEnabled:false},
  ios:{backgroundColor:'#dceeff',contentInset:'automatic'},
};
export default config;
