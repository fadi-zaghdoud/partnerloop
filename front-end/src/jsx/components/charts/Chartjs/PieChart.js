import React from "react";
import { Pie } from "react-chartjs-2";
import 'chart.js/auto';

const PieChart = ({ data, height = 300, options = {} }) => {
    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: true,
                position: 'bottom',
                labels: {
                    padding: 20,
                    usePointStyle: true,
                },
            },
            tooltip: {
                enabled: true,
                callbacks: {
                    label: function(context) {
                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                        const percentage = ((context.parsed / total) * 100).toFixed(1);
                        return `${context.label}: $${context.parsed.toLocaleString()} (${percentage}%)`;
                    },
                },
            },
        },
        ...options,
    };

    return (
        <div style={{ height: `${height}px` }}>
            <Pie data={data} options={defaultOptions} />
        </div>
    );
};

export default PieChart;
