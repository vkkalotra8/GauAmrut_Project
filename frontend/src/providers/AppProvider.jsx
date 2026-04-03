import { Provider } from 'react-redux';
import store from '../redux/store';
import RealtimeProvider from './RealtimeProvider';

export function AppProvider({ children }) {
  return (
    <Provider store={store}>
      <RealtimeProvider>{children}</RealtimeProvider>
    </Provider>
  );
}

export default AppProvider;
