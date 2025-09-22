// src/store/store.js
import { createStore, combineReducers, applyMiddleware, compose } from 'redux';
import thunk from 'redux-thunk';
import PostsReducer from './reducers/PostsReducer';
import { AuthReducer } from './reducers/AuthReducer';
import todoReducers from './reducers/Reducers';
import chatReducer from './reducers/chatSlice'; // <-- if chat exists

const rootReducer = combineReducers({
  posts: PostsReducer,
  auth: AuthReducer,
  todoReducers,
  chat: chatReducer, // <-- include if chatSlice is used
  // form: reduxFormReducer,
});

const composeEnhancers = window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__ || compose;

export const store = createStore(
  rootReducer,
  composeEnhancers(applyMiddleware(thunk))
);
