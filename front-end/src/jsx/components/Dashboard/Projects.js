import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Dropdown, Modal } from 'react-bootstrap';
import swal from "sweetalert";
import { nanoid } from 'nanoid';
import axiosInstance from '../../../services/AxiosInstance';
import ClientSelector from '../ClientSelector';
import MembersSelector from '../MembersSelector';

//Images
import card1 from './../../../images/project/img1.jpg';
import card2 from './../../../images/project/img2.jpg';
import card3 from './../../../images/project/img3.jpg';
import card4 from './../../../images/project/img4.jpg';
import card5 from './../../../images/project/img5.jpg';
import card6 from './../../../images/project/img6.jpg';
import card7 from './../../../images/project/img7.jpg';
import card8 from './../../../images/project/img8.jpg';
import user from './../../../images/project/user.jpg';

const CardListBlog = [
	{ 
		id:1, image: card1, Cust_Id:"01234",  Date_Join:"19/02/2023", 
		Cust_Name: "Munaroh Steffani", Location:"India"
	},
	{ 
		id:2, image: card2, Cust_Id:"01235", Date_Join:"20/03/2023", 
		Cust_Name: "Geovanny Anderson", 	Location:"London " 
	},
	{ 
		id:3, image: card3, Cust_Id:"01236", Date_Join:"21/04/2023", 
		Cust_Name: "Louis Ali", Location:"Afghanistan" 
	},
	{ 
		id:4, image: card4, Cust_Id:"01237", Date_Join:"22/05/2023", 
		Cust_Name: "Marquezz", Location:"Belgium" 
	},
	{ 
		id:5, image: card5, Cust_Id:"01238", Date_Join:"23/06/2023", 
		Cust_Name: "Richard ", Location:"Colombia" 
	},
	{ 
		id:6, image: card6, Cust_Id:"01239", Date_Join:"24/07/2023", 
		Cust_Name: "Andrew Stevano",  	Location:"Czechia"
	},
	{ 
		id:7, image: card7, Cust_Id:"01240", Date_Join:"25/08/2023", 
		Cust_Name: "Cathenna ",  Location:"El Salvador"
	},
	{ 
		id:8, image: card8, Cust_Id:"01241", Date_Join:"26/09/2023", 
		Cust_Name: "Hrisovalantis ",  	Location:"Guatemala"
	} 
];

const PostPage = () => {
	
    const [postModal, setPostModal] = useState(false);
    const [editModal, setEditModal] = useState(false);
    const [editingProject, setEditingProject] = useState(null);
    const [projects, setProjects] = useState([]);
    const [filteredProjects, setFilteredProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [updating, setUpdating] = useState(false);
    
    // Form data state
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        status: 'ACTIVE',
        endDate: '',
        client: '',
        members: [],
        projectAvatar: 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'
    });
    
    // Client selector state
    const [selectedClient, setSelectedClient] = useState(null);
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [userRole, setUserRole] = useState(null);
    const [userRoleLoading, setUserRoleLoading] = useState(true);
    const [currentUserId, setCurrentUserId] = useState(null);
    
    // Avatar upload state
    const [avatarPreview, setAvatarPreview] = useState('https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png');
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    
    // Original project data for change detection
    const [originalProjectData, setOriginalProjectData] = useState(null);

    // Fetch projects from backend
    const fetchProjects = async () => {
        try {
            setLoading(true);
            const response = await axiosInstance.get('/projects');
            setProjects(response.data);
        } catch (error) {
            console.error('Error fetching projects:', error);
            swal('Error', 'Failed to load projects', 'error');
        } finally {
            setLoading(false);
        }
    };

    // Filter projects based on user role
    const filterProjects = useCallback((allProjects, userRole, userId) => {
        // The backend already filters projects based on user role and permissions
        // So we can return all projects from the backend
        return allProjects;
    }, []);

    // Load projects on component mount
    useEffect(() => {
        fetchProjects();
        getUserRole();
    }, []);

    // Apply filtering whenever projects, userRole, or currentUserId changes
    useEffect(() => {
        if (projects.length > 0 && userRole) {
            if (userRole === 'ADMIN') {
                // For admin users, show all projects
                setFilteredProjects(projects);
            } else if (currentUserId) {
                // For non-admin users, filter based on membership/client relationship
                const filtered = filterProjects(projects, userRole, currentUserId);
                setFilteredProjects(filtered);
            } else {
                // If user role is loaded but user ID is not yet available, show empty
                setFilteredProjects([]);
            }
        } else {
            setFilteredProjects([]);
        }
    }, [projects, userRole, currentUserId, filterProjects]);

    // Debug useEffect to track selectedClient and selectedMembers changes
    useEffect(() => {
        console.log('=== STATE CHANGE DEBUG ===');
        console.log('selectedClient changed:', selectedClient);
        console.log('selectedMembers changed:', selectedMembers);
        console.log('editModal is open:', editModal);
    }, [selectedClient, selectedMembers, editModal]);

    // Effect to handle edit modal data population
    useEffect(() => {
        if (editModal && editingProject) {
            console.log('=== EDIT MODAL DATA POPULATION ===');
            console.log('Editing project:', editingProject);
            
            // Set selected client
            let clientData = null;
            if (editingProject.clientId) {
                if (typeof editingProject.clientId === 'object' && editingProject.clientId._id) {
                    clientData = {
                        _id: editingProject.clientId._id,
                        firstName: editingProject.clientId.firstName,
                        lastName: editingProject.clientId.lastName,
                        avatar: editingProject.clientId.avatar
                    };
                } else if (typeof editingProject.clientId === 'string') {
                    clientData = { _id: editingProject.clientId };
                }
            }
            
            // Set selected members
            let membersData = [];
            if (editingProject.members && Array.isArray(editingProject.members) && editingProject.members.length > 0) {
                membersData = editingProject.members.map(member => {
                    if (typeof member === 'object' && member._id) {
                        return {
                            _id: member._id,
                            firstName: member.firstName,
                            lastName: member.lastName,
                            avatar: member.avatar
                        };
                    } else if (typeof member === 'string') {
                        return { _id: member };
                    } else {
                        return null;
                    }
                }).filter(member => member !== null);
            }
            
            // Set the data
            setSelectedClient(clientData);
            setSelectedMembers(membersData);
            
            console.log('Modal data set - Client:', clientData);
            console.log('Modal data set - Members:', membersData);
        } else if (!editModal) {
            // Reset form when modal closes
            console.log('=== EDIT MODAL CLOSED - RESETTING FORM ===');
            setSelectedClient(null);
            setSelectedMembers([]);
            setEditingProject(null);
            setOriginalProjectData(null);
        }
    }, [editModal, editingProject]);

    // Get current user's role and ID
    const getUserRole = async () => {
        try {
            setUserRoleLoading(true);
            const response = await axiosInstance.get('/users/me');
            setUserRole(response.data.data.user.userType);
            setCurrentUserId(response.data.data.user._id);
        } catch (error) {
            console.error('Error fetching user role:', error);
            setUserRole('EXTERNAL'); // Default to external if error
        } finally {
            setUserRoleLoading(false);
        }
    };

    // Create new project
    const createProject = async (projectData) => {
        try {
            setCreating(true);
            console.log('Creating project:', projectData);
            
            // Validate required fields
            const requiredFields = ['title', 'endDate', 'client', 'clientId'];
            const missingFields = requiredFields.filter(field => !projectData[field]);
            
            if (missingFields.length > 0) {
                throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
            }
            
            const response = await axiosInstance.post('/projects', projectData);
            console.log('Project created:', response.data);
            
            // Show success notification
            swal('Success', 'Project created successfully!', 'success');
            

            
            // Add the new project to the list
            setProjects(prevProjects => [...prevProjects, response.data]);
            // Note: filteredProjects will be updated automatically by the useEffect
            
            swal('Success!', 'Project created successfully', 'success');
            setPostModal(false);
            
            // Reset form
            setFormData({
                title: '',
                description: '',
                status: 'ACTIVE',
                endDate: '',
                client: '',
                members: [],
                projectAvatar: 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'
            });
            setSelectedClient(null);
            setSelectedMembers([]);
            setAvatarPreview('https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png');
        } catch (error) {
            console.error('Error creating project:', error);
            console.error('Error response:', error.response);
            console.error('Error response data:', error.response?.data);
            console.error('Error response status:', error.response?.status);
            
            // Handle specific error cases
            if (error.response?.data?.error === 'Validation failed') {
                const errorDetails = error.response.data.details.join('\n');
                swal('Validation Error', errorDetails, 'error');
            } else if (error.message.includes('Missing required fields')) {
                swal('Validation Error', error.message, 'error');
            } else {
                let errorMessage = 'Failed to create project';
                
                if (error.response?.data?.details && Array.isArray(error.response.data.details)) {
                    errorMessage = error.response.data.details.join(', ');
                } else if (error.response?.data?.error) {
                    errorMessage = error.response.data.error;
                } else if (error.response?.data?.message) {
                    errorMessage = error.response.data.message;
                } else if (error.message) {
                    errorMessage = error.message;
                }
                
                swal('Error', errorMessage, 'error');
            }
        } finally {
            setCreating(false);
        }
    };

    // Handle form input changes
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Handle client selection
    const handleClientSelect = (client) => {
        setSelectedClient(client);
        if (client) {
            setFormData(prev => ({
                ...prev,
                client: `${client.firstName} ${client.lastName}`
            }));
        } else {
            setFormData(prev => ({
                ...prev,
                client: ''
            }));
        }
    };

    // Handle members selection
    const handleMembersSelect = (members) => {
        setSelectedMembers(members);
    };
    
    // Check if form data has changed
    const hasFormChanged = () => {
        if (!originalProjectData) return false;
        
        // Compare basic form fields
        const basicFieldsChanged = 
            formData.title !== originalProjectData.title ||
            formData.description !== originalProjectData.description ||
            formData.status !== originalProjectData.status ||
            formData.endDate !== originalProjectData.endDate ||
            formData.projectAvatar !== originalProjectData.projectAvatar;
        
        // Compare client
        const currentClientId = selectedClient?._id;
        const originalClientId = originalProjectData.clientId?._id || originalProjectData.clientId;
        const clientChanged = currentClientId !== originalClientId;
        
        // Compare members
        const currentMemberIds = selectedMembers.map(member => member._id).sort();
        const originalMemberIds = (originalProjectData.members || []).map(member => 
            typeof member === 'object' ? member._id : member
        ).sort();
        const membersChanged = JSON.stringify(currentMemberIds) !== JSON.stringify(originalMemberIds);
        
        return basicFieldsChanged || clientChanged || membersChanged;
    };

    // Handle avatar file input
    const handleAvatarChange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            swal('Error', 'Please select a valid image file.', 'error');
            return;
        }
        setUploadingAvatar(true);
        try {
            const data = new FormData();
            data.append('file', file);
            data.append('upload_preset', 'PartnerLoop'); // Your Cloudinary unsigned preset
            const res = await fetch('https://api.cloudinary.com/v1_1/dkkfaszir/image/upload', {
                method: 'POST',
                body: data,
            });
            const result = await res.json();
            if (result.secure_url) {
                setFormData(prev => ({ ...prev, projectAvatar: result.secure_url }));
                setAvatarPreview(result.secure_url);
            } else {
                swal('Error', 'Failed to upload image to Cloudinary.', 'error');
            }
        } catch (err) {
            swal('Error', 'Error uploading image.', 'error');
        } finally {
            setUploadingAvatar(false);
        }
    };

    // Handle form submission
    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validation
        if (!formData.title.trim()) {
            swal('Error', 'Please enter project title', 'error');
            return;
        }
        // Check for duplicate title in loaded projects
        const titleExists = projects.some(
            (p) => p.title.trim().toLowerCase() === formData.title.trim().toLowerCase()
        );
        if (titleExists) {
            swal('Error', 'A project with this name already exists. Please choose a different name.', 'error');
            return;
        }
        if (!selectedClient) {
            swal('Error', 'Please select a client', 'error');
            return;
        }
        
        if (selectedMembers.length === 0) {
            swal('Error', 'Please select at least one team member', 'error');
            return;
        }
        
        if (!formData.endDate) {
            swal('Error', 'Please select end date', 'error');
            return;
        }
        
        // Create project with client ID and member IDs
        const projectData = {
            ...formData,
            clientId: selectedClient._id, // Add client ID for reference
            members: selectedMembers.map(member => member._id) // Add member IDs
        };
        await createProject(projectData);
    };

    // Edit project
    const handleEditClick = (project) => {
        console.log('=== EDIT PROJECT CLICKED ===');
        console.log('Project data:', project);
        console.log('Project clientId:', project.clientId);
        console.log('Project members:', project.members);
        
        // Set the project to edit and open modal
        setEditingProject(project);
        
        // Store original project data for change detection
        setOriginalProjectData({
            title: project.title,
            description: project.description || '',
            status: project.status,
            endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
            client: project.client,
            clientId: project.clientId,
            members: project.members,
            projectAvatar: project.projectAvatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'
        });
        
        // Set form data
        setFormData({
            title: project.title,
            description: project.description || '',
            status: project.status,
            endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
            client: project.client,
            members: [],
            projectAvatar: project.projectAvatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'
        });
        
        // Set avatar preview
        setAvatarPreview(project.projectAvatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png');
        
        // Open the edit modal
        setEditModal(true);
        
        console.log('=== EDIT MODAL OPENED ===');
    };

    // Update project
    const handleUpdateProject = async (projectData) => {
        try {
            setUpdating(true);
            console.log('Updating project:', projectData);
            
            const response = await axiosInstance.put(`/projects/${editingProject._id}`, projectData);
            console.log('Project updated:', response.data);
            
            // Update the project in the list
            setProjects(prevProjects => prevProjects.map(project => 
                project._id === editingProject._id ? response.data : project
            ));
            
            swal('Success!', 'Project updated successfully', 'success');
            setEditModal(false);
            setEditingProject(null);
            
            // Reset form
            setFormData({
                title: '',
                description: '',
                status: 'ACTIVE',
                endDate: '',
                client: '',
                members: [],
                projectAvatar: 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'
            });
            setSelectedClient(null);
            setSelectedMembers([]);
            setAvatarPreview('https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png');
        } catch (error) {
            console.error('Error updating project:', error);
            console.error('Error response:', error.response);
            console.error('Error response data:', error.response?.data);
            console.error('Error response status:', error.response?.status);
            
            let errorMessage = 'Failed to update project';
            
            if (error.response?.data?.details && Array.isArray(error.response.data.details)) {
                errorMessage = error.response.data.details.join(', ');
            } else if (error.response?.data?.error) {
                errorMessage = error.response.data.error;
            } else if (error.response?.data?.message) {
                errorMessage = error.response.data.message;
            } else if (error.message) {
                errorMessage = error.message;
            }
            
            swal('Error', errorMessage, 'error');
        } finally {
            setUpdating(false);
        }
    };

    // Handle update form submission
    const handleUpdateSubmit = async (e) => {
        e.preventDefault();
        
        // Validation
        if (!formData.title.trim()) {
            swal('Error', 'Please enter project title', 'error');
            return;
        }
        // Check for duplicate title in loaded projects (excluding current project)
        const titleExists = projects.some(
            (p) => p._id !== editingProject._id && p.title.trim().toLowerCase() === formData.title.trim().toLowerCase()
        );
        if (titleExists) {
            swal('Error', 'A project with this name already exists. Please choose a different name.', 'error');
            return;
        }
        if (!selectedClient) {
            swal('Error', 'Please select a client', 'error');
            return;
        }
        
        if (selectedMembers.length === 0) {
            swal('Error', 'Please select at least one team member', 'error');
            return;
        }
        
        if (!formData.endDate) {
            swal('Error', 'Please select end date', 'error');
            return;
        }
        
        // Update project with client ID and member IDs
        const projectData = {
            ...formData,
            clientId: selectedClient._id, // Add client ID for reference
            members: selectedMembers.map(member => member._id) // Add member IDs
        };
        await handleUpdateProject(projectData);
    };

    // Delete project
    const handleDeleteClick = async (projectId) => {
        try {
            const result = await swal({
                title: "Are you sure?",
                text: "Once deleted, you will not be able to recover this project!",
                icon: "warning",
                buttons: true,
                dangerMode: true,
            });

            if (result) {
                await axiosInstance.delete(`/projects/${projectId}`);
                setProjects(prevProjects => prevProjects.filter(project => project._id !== projectId));
                // Note: filteredProjects will be updated automatically by the useEffect
                swal('Success!', 'Project deleted successfully', 'success');
            }
        } catch (error) {
            console.error('Error deleting project:', error);
            swal('Error', 'Failed to delete project', 'error');
        }
    };

    return(
        <>
			{!userRoleLoading && userRole === 'ADMIN' && (
			<div className="mb-sm-5 mb-3 d-flex flex-wrap align-items-center text-head">
				<button 
					className="btn btn-primary font-w600 mb-2 me-auto"
					onClick={() => setPostModal(true)}
				>
					+ New Project
				</button>
			</div>
			)}

            {/* Project Creation Modal */}
            <Modal show={postModal} onHide={() => setPostModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Create New Project</Modal.Title>
                </Modal.Header>
                <form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <div className="row">
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Project Title *</label>
                                    <input 
                                        type="text" 
                                        className="form-control" 
                                        name="title"
                                        value={formData.title}
                                        onChange={handleInputChange}
                                        placeholder="Enter project title"
                                        maxLength="100"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Client *</label>
                                    <ClientSelector
                                        selectedClient={selectedClient}
                                        onClientSelect={handleClientSelect}
                                        userRole={userRole}
                                        placeholder="Select a client"
                                    />
                                </div>
                            </div>
                        </div>
                        {/* Avatar Upload */}
                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Project Avatar</label>
                            <input
                                type="file"
                                accept="image/*"
                                className="form-control"
                                onChange={handleAvatarChange}
                                disabled={uploadingAvatar}
                            />
                            {uploadingAvatar && <div className="text-info">Uploading...</div>}
                            {avatarPreview && (
                                <div className="mt-2">
                                    <img src={avatarPreview} alt="Project Avatar Preview" style={{ maxWidth: 120, maxHeight: 120, borderRadius: 8 }} />
                                </div>
                            )}
                        </div>
                        
                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Description</label>
                            <textarea 
                                className="form-control" 
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                placeholder="Enter project description"
                                rows="3"
                                maxLength="1000"
                            />
                        </div>

                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Members *</label>
                            <MembersSelector
                                selectedMembers={selectedMembers}
                                onMembersSelect={handleMembersSelect}
                                userRole={userRole}
                                placeholder="Select team members"
                            />
                        </div>
                        
                        <div className="row">
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">End Date *</label>
                                    <input 
                                        type="date" 
                                        className="form-control" 
                                        name="endDate"
                                        value={formData.endDate}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    <small className="text-muted">Start date will be automatically set to today</small>
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Status</label>
                                    <select 
                                        className="form-control" 
                                        name="status"
                                        value={formData.status}
                                        onChange={handleInputChange}
                                    >
                                        <option value="ACTIVE">Active</option>
                                        <option value="ON_HOLD">On Hold</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CANCELLED">Cancelled</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <button 
                            type="button" 
                            className="btn btn-secondary" 
                            onClick={() => setPostModal(false)}
                            disabled={creating}
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit" 
                            className="btn btn-primary" 
                            disabled={creating || selectedMembers.length === 0}
                        >
                            {creating ? 'Creating...' : 'Create Project'}
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>

            {/* Edit Project Modal */}
            <Modal show={editModal} onHide={() => setEditModal(false)} size="lg">
                <Modal.Header closeButton>
                    <Modal.Title>Edit Project</Modal.Title>
                </Modal.Header>
                <form onSubmit={handleUpdateSubmit}>
                    <Modal.Body>
                        <div className="row">
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Project Title *</label>
                                    <input 
                                        type="text" 
                                        className="form-control" 
                                        name="title"
                                        value={formData.title}
                                        onChange={handleInputChange}
                                        placeholder="Enter project title"
                                        maxLength="100"
                                        required
                                    />
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Client *</label>
                                    <ClientSelector
                                        selectedClient={selectedClient}
                                        onClientSelect={handleClientSelect}
                                        userRole={userRole}
                                        placeholder="Select a client"
                                    />
                                </div>
                            </div>
                        </div>
                        {/* Avatar Upload */}
                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Project Avatar</label>
                            <input
                                type="file"
                                accept="image/*"
                                className="form-control"
                                onChange={handleAvatarChange}
                                disabled={uploadingAvatar}
                            />
                            {uploadingAvatar && <div className="text-info">Uploading...</div>}
                            {avatarPreview && (
                                <div className="mt-2">
                                    <img src={avatarPreview} alt="Project Avatar Preview" style={{ maxWidth: 120, maxHeight: 120, borderRadius: 8 }} />
                                </div>
                            )}
                        </div>
                        
                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Description</label>
                            <textarea 
                                className="form-control" 
                                name="description"
                                value={formData.description}
                                onChange={handleInputChange}
                                placeholder="Enter project description"
                                rows="3"
                                maxLength="1000"
                            />
                        </div>

                        <div className="form-group mb-3">
                            <label className="text-black font-w500">Members *</label>
                            <MembersSelector
                                selectedMembers={selectedMembers}
                                onMembersSelect={handleMembersSelect}
                                userRole={userRole}
                                placeholder="Select team members"
                            />
                        </div>
                        
                        <div className="row">
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">End Date *</label>
                                    <input 
                                        type="date" 
                                        className="form-control" 
                                        name="endDate"
                                        value={formData.endDate}
                                        onChange={handleInputChange}
                                        required
                                    />
                                    <small className="text-muted">Start date will be automatically set to today</small>
                                </div>
                            </div>
                            <div className="col-md-6">
                                <div className="form-group mb-3">
                                    <label className="text-black font-w500">Status</label>
                                    <select 
                                        className="form-control" 
                                        name="status"
                                        value={formData.status}
                                        onChange={handleInputChange}
                                    >
                                        <option value="ACTIVE">Active</option>
                                        <option value="ON_HOLD">On Hold</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CANCELLED">Cancelled</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <button 
                            type="button" 
                            className="btn btn-secondary" 
                            onClick={() => setEditModal(false)}
                            disabled={updating}
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit" 
                            className="btn btn-primary" 
                            disabled={updating || selectedMembers.length === 0 || !hasFormChanged()}
                        >
                            {updating ? 'Updating...' : 'Update Project'}
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>

            {/* Projects List */}
            <div className="row">
                {loading ? (
                    <div className="col-12 text-center">
                        <p>Loading projects...</p>
                    </div>
                ) : filteredProjects.length === 0 ? (
                    <div className="col-12 text-center">
                        <p>
                            {!userRoleLoading && userRole === 'ADMIN' 
                                ? 'No projects found. Create your first project!' 
                                : userRole === 'INTERNAL' 
                                    ? 'No projects assigned to you found.' 
                                    : userRole === 'EXTERNAL' 
                                        ? 'No projects where you are the client found.' 
                                        : 'No projects found.'
                            }
                        </p>
                    </div>
                ) : (
                    filteredProjects.map((project, index) => (
                        <div className="col-xl-3 col-xxl-4 col-lg-6 col-md-6 col-sm-6" key={project._id || index}>
                          <div className="card project-boxed">
                            <div className="img-bx">
                              <img src={project.projectAvatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1753624484/d_project_uay1th.png'} alt="" className="me-3 card-list-img w-100" width="130" />
                            </div>
                            <div className="card-header align-items-start">
                              <div>
                                <p className="fs-14 mb-2 text-primary">#{project._id?.slice(-5) || index}</p>
                                <h6 className="fs-18 font-w500 mb-3">
                                  <Link to={`/project-details/${encodeURIComponent(project.title)}`} className="text-black user-name">
                                    {project.title}
                                  </Link>
                                </h6>
                                <div className="text-dark fs-14 text-nowrap">
                                  <i className="fas fa-calendar-alt me-2" aria-hidden="true"></i>
                                  Created on {project.createdAt ? new Date(project.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '-'}
                                </div>
                              </div>
                               {!userRoleLoading && userRole === 'ADMIN' && (
                              <Dropdown>
                                <Dropdown.Toggle variant="" as="div" className="btn-link i-false">
                                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                                       <path d="M12 13C12.5523 13 13 12.5523 13 12C13 11.4477 12.5523 11 12 11C11.4477 11 11 11.4477 11 12C11 12.5523 11.4477 13 12 13Z"
                                         stroke="black" strokeWidth="2" />
                                       <path d="M12 6C12.5523 6 13 5.55228 13 5C13 4.44772 12.5523 4 12 4C11.4477 4 11 4.44772 11 5C11 5.55228 11.4477 6 12 6Z"
                                         stroke="black" strokeWidth="2" />
                                       <path d="M12 20C12.5523 20 13 19.5523 13 19C13 18.4477 12.5523 18 12 18C11.4477 18 11 18.4477 11 19C11 19.5523 11.4477 20 12 20Z"
                                         stroke="black" strokeWidth="2" />
                                  </svg>
                                </Dropdown.Toggle>

                                <Dropdown.Menu alignRight className="dropdown-menu-right">
                                     <Dropdown.Item 
                                       onClick={() => handleEditClick(project)}
                                       style={{ color: '#000000' }}
                                     >
                                    Edit
                                  </Dropdown.Item>
                                     <Dropdown.Item 
                                       className="text-danger" 
                                       onClick={() => handleDeleteClick(project._id)}
                                       style={{ color: '#dc3545' }}
                                     >
                                    Delete
                                  </Dropdown.Item>
                                </Dropdown.Menu>
                              </Dropdown>
                               )}
                            </div>
                            <div className="card-body p-0 pb-3">
                              <ul className="list-group list-group-flush">
                                <li className="list-group-item">
                                  <span className="mb-0 title">Deadline Date</span> :
                                  <span className="text-black ms-2">{project.endDate ? new Date(project.endDate).toLocaleDateString() : '-'}</span>
                                </li>
                                <li className="list-group-item">
                                  <span className="mb-0 title">Client Name</span> :
                                  <span className="text-black ms-2">{project.client}</span>
                                </li>
                              </ul>
                              <div className="px-3 pt-3">
                                <div className="row">
                                  <div className="col-6">
                                    <Link to={`/project-details/${encodeURIComponent(project.title)}`} className="btn btn-primary btn-sm w-100">
                                      <i className="fas fa-eye me-1"></i> View Details
                                    </Link>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                    ))
                )}
            </div>
        </>
    );
};

export default PostPage;