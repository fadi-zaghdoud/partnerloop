// src/store/rootReducers.js (or wherever your rootReducers file is)
import { combineReducers } from 'redux';
import todoReducers from './Reducers'; // existing reducer
import chatReducer from './reducers/chatSlice'; // 👈 import the chatSlice reducer

const rootReducers = combineReducers({
  todoReducers,
  chat: chatReducer, // 👈 add chat state under 'chat'
});

export default rootReducers;
