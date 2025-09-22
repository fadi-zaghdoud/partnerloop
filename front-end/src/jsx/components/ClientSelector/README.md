# Client Selector Component

A modular React component for selecting external clients in project creation forms.

## Features

- **Modal-based selection**: Opens a modal with a searchable list of external users
- **Live search**: Filter users by name or email in real-time with debounced search
- **User-friendly interface**: Shows avatars, full names, and emails
- **Single selection**: Only one client can be selected at a time
- **Removable selection**: Selected client displayed as a chip with remove button
- **Permission-based access**: Only admins can select clients
- **Error handling**: Displays error messages for failed API calls
- **Loading states**: Shows spinner during API calls
- **Responsive design**: Works on all screen sizes
- **Accessibility**: Proper ARIA labels and keyboard navigation

## API Endpoint

The component fetches external users from `/api/users/external` with the following filters:
- `userType: 'EXTERNAL'`
- `status: 'APPROVED'`
- `isActive: true`

### Query Parameters
- `search` (optional): Search term to filter users by name or email

### Response Format
```json
{
  "status": "success",
  "results": 1,
  "data": {
    "users": [
      {
        "_id": "user_id",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john.doe@example.com",
        "avatar": "https://res.cloudinary.com/..."
      }
    ]
  }
}
```

## Usage

### Basic Usage

```jsx
import ClientSelector from './components/ClientSelector';

const ProjectForm = () => {
  const [selectedClient, setSelectedClient] = useState(null);
  const [userRole, setUserRole] = useState(null);

  return (
    <ClientSelector
      selectedClient={selectedClient}
      onClientSelect={setSelectedClient}
      userRole={userRole}
      placeholder="Select a client for this project"
    />
  );
};
```

### Advanced Usage with Permission Check

```jsx
import React, { useState, useEffect } from 'react';
import ClientSelector from './components/ClientSelector';
import axiosInstance from '../services/AxiosInstance';

const ProjectForm = () => {
  const [selectedClient, setSelectedClient] = useState(null);
  const [userRole, setUserRole] = useState(null);

  // Get current user's role
  useEffect(() => {
    const getUserRole = async () => {
      try {
        const response = await axiosInstance.get('/users/me');
        setUserRole(response.data.data.user.userType);
      } catch (error) {
        console.error('Error fetching user role:', error);
        setUserRole('EXTERNAL');
      }
    };
    getUserRole();
  }, []);

  const handleClientSelect = (client) => {
    setSelectedClient(client);
  };

  return (
    <form>
      <div className="form-group">
        <label>Client</label>
        <ClientSelector
          selectedClient={selectedClient}
          onClientSelect={handleClientSelect}
          userRole={userRole}
          disabled={false}
          placeholder="Select a client for this project"
          className="mb-3"
        />
      </div>
    </form>
  );
};
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `selectedClient` | `Object \| null` | `null` | The currently selected client object |
| `onClientSelect` | `Function` | Required | Callback function called when a client is selected or removed |
| `userRole` | `string` | `null` | Current user's role for permission checking |
| `disabled` | `boolean` | `false` | Whether the selector is disabled |
| `className` | `string` | `''` | Additional CSS classes |
| `placeholder` | `string` | `"Select Client"` | Placeholder text when no client is selected |

## Client Object Structure

```javascript
{
  _id: "user_id",
  firstName: "John",
  lastName: "Doe", 
  email: "john.doe@example.com",
  avatar: "https://res.cloudinary.com/..."
}
```

## Permission System

The component automatically checks user permissions:
- **ADMIN** users can select clients
- **MANAGER**, **EXTERNAL**, and **INTERNAL** users see "No permission to select client" message
- The button is disabled for users without permission

## Styling

The component uses Bootstrap classes and can be customized with additional CSS classes. The modal uses Bootstrap's Modal component and follows the existing design system.

## Error Handling

The component handles various error scenarios:
- Network errors
- API errors
- Empty results
- Invalid responses
- Permission errors

Error messages are displayed in a Bootstrap alert within the modal.

## Dependencies

- React
- React Bootstrap
- Axios (via AxiosInstance)

## Browser Support

- Modern browsers (ES6+)
- Internet Explorer 11+ (with polyfills)

## Accessibility

- Proper ARIA labels
- Keyboard navigation support
- Screen reader friendly
- Focus management
- Semantic HTML structure

## Integration Example

The component has been integrated into the existing project creation form in `Projects.js`. It replaces the simple text input with a full-featured client selector that:

1. Fetches external users from the API
2. Allows searching and filtering
3. Displays user avatars and information
4. Handles permissions automatically
5. Stores both client name and ID for data integrity 