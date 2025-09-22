import React, { useState, useEffect } from 'react';
import { Card, Form, Button, Alert } from 'react-bootstrap';
import ClientSelector from './ClientSelector';
import axiosInstance from '../../../services/AxiosInstance';

const ClientSelectorDemo = () => {
  const [selectedClient, setSelectedClient] = useState(null);
  const [isDisabled, setIsDisabled] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const [formData, setFormData] = useState({
    projectName: '',
    description: ''
  });

  // Get current user's role
  useEffect(() => {
    const getUserRole = async () => {
      try {
        const response = await axiosInstance.get('/users/me');
        setUserRole(response.data.data.user.userType);
      } catch (error) {
        console.error('Error fetching user role:', error);
        setUserRole('EXTERNAL'); // Default to external if error
      }
    };
    getUserRole();
  }, []);

  const handleClientSelect = (client) => {
    setSelectedClient(client);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Form submitted with:', {
      ...formData,
      client: selectedClient
    });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div className="container-fluid">
      <div className="row">
        <div className="col-12">
          <Card>
            <Card.Header>
              <h4 className="card-title">Client Selector Demo</h4>
              <p className="text-muted mb-0">Current user role: {userRole}</p>
            </Card.Header>
            <Card.Body>
              <Form onSubmit={handleSubmit}>
                <div className="row">
                  <div className="col-md-6">
                    <Form.Group className="mb-3">
                      <Form.Label>Project Name</Form.Label>
                      <Form.Control
                        type="text"
                        name="projectName"
                        value={formData.projectName}
                        onChange={handleInputChange}
                        placeholder="Enter project name"
                        required
                      />
                    </Form.Group>
                  </div>
                  <div className="col-md-6">
                    <Form.Group className="mb-3">
                      <Form.Label>Client</Form.Label>
                      <ClientSelector
                        selectedClient={selectedClient}
                        onClientSelect={handleClientSelect}
                        userRole={userRole}
                        disabled={isDisabled}
                        placeholder="Select a client for this project"
                      />
                    </Form.Group>
                  </div>
                </div>

                <Form.Group className="mb-3">
                  <Form.Label>Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    placeholder="Enter project description"
                  />
                </Form.Group>

                <div className="mb-3">
                  <Form.Check
                    type="checkbox"
                    id="disableSelector"
                    label="Disable Client Selector"
                    checked={isDisabled}
                    onChange={(e) => setIsDisabled(e.target.checked)}
                  />
                </div>

                {selectedClient && (
                  <Alert variant="info" className="mb-3">
                    <strong>Selected Client:</strong> {selectedClient.firstName} {selectedClient.lastName} ({selectedClient.email})
                  </Alert>
                )}

                <Button type="submit" variant="primary" disabled={!selectedClient}>
                  Create Project
                </Button>
              </Form>
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ClientSelectorDemo; 