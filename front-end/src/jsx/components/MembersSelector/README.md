# Members Selector Component

A reusable React component for selecting multiple internal team members in project forms.

## Features

- **Multi-selection**: Select multiple internal users (userType: 'INTERNAL')
- **Search functionality**: Live search by name or email
- **Visual feedback**: Selected users are highlighted with checkmarks
- **Tag display**: Selected members shown as removable tags/pills
- **Permission-based**: Only accessible to ADMIN users
- **Consistent styling**: Matches the ClientSelector component design

## API Endpoint

The component fetches data from: `/api/users/internal`

**Query Parameters:**
- `search` (optional): Filter users by name or email

**Response Format:**
```json
{
  "status": "success",
  "results": 5,
  "data": {
    "users": [
      {
        "_id": "user_id",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "avatar": "https://..."
      }
    ]
  }
}
```

## Usage

### Basic Usage

```jsx
import MembersSelector from '../components/MembersSelector';

const MyForm = () => {
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [userRole, setUserRole] = useState('ADMIN');

  const handleMembersSelect = (members) => {
    setSelectedMembers(members);
  };

  return (
    <MembersSelector
      selectedMembers={selectedMembers}
      onMembersSelect={handleMembersSelect}
      userRole={userRole}
      placeholder="Select team members"
    />
  );
};
```

### Advanced Usage

```jsx
<MembersSelector
  selectedMembers={selectedMembers}
  onMembersSelect={handleMembersSelect}
  userRole={userRole}
  disabled={false}
  className="custom-class"
  placeholder="Choose project team members"
/>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `selectedMembers` | Array | `[]` | Array of selected user objects |
| `onMembersSelect` | Function | Required | Callback when members selection changes |
| `userRole` | String | `null` | Current user's role for permission check |
| `disabled` | Boolean | `false` | Whether the selector is disabled |
| `className` | String | `''` | Additional CSS classes |
| `placeholder` | String | `"Select Members"` | Button placeholder text |

## Member Object Structure

```javascript
{
  _id: "user_id",
  firstName: "John",
  lastName: "Doe", 
  email: "john@example.com",
  avatar: "https://res.cloudinary.com/..."
}
```

## Permission System

The component checks if the current user has permission to select members:

- **ADMIN**: Full access
- **MANAGER**: No access (shows "No permission to select members")
- **INTERNAL**: No access (shows "No permission to select members")
- **EXTERNAL**: No access (shows "No permission to select members")

## Styling

The component uses Bootstrap classes and matches the existing design system:

- **Button**: Primary/outline-primary variants
- **Modal**: Bootstrap modal with search input
- **Tags**: Bootstrap badges with avatars and remove buttons
- **List**: Bootstrap list group with hover effects

## Form Integration

When submitting forms, include the selected member IDs:

```javascript
const handleSubmit = (e) => {
  e.preventDefault();
  
  const formData = {
    projectName: "My Project",
    description: "Project description",
    members: selectedMembers.map(member => member._id) // Array of user IDs
  };
  
  // Submit to API
  createProject(formData);
};
```

## Error Handling

The component handles various error scenarios:

- **API errors**: Shows error message in modal
- **Network issues**: Graceful fallback with error state
- **Permission denied**: Disabled state with appropriate message
- **No results**: Shows "No internal members found" message

## Dependencies

- React (hooks: useState, useEffect, useCallback)
- React Bootstrap (Modal, Button, Form, ListGroup, Badge)
- Axios (for API calls)

## Browser Support

- Modern browsers with ES6+ support
- React 16.8+ (for hooks)

## Accessibility

- Keyboard navigation support
- Screen reader friendly
- ARIA labels and roles
- Focus management

## Example Integration

See `MembersSelectorDemo.js` for a complete working example. 