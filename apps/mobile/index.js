import { AppRegistry } from 'react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import App from './App';
import { name as appName } from './app.json';

// Register background handler for FCM messages received while app is backgrounded or killed
setBackgroundMessageHandler(getMessaging(), async (_remoteMessage) => {
  // Headless background notification processing
});

AppRegistry.registerComponent(appName, () => App);
